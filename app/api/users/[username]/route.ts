import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ username: string }> };

export async function GET(_request: NextRequest, context: Context) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const { username } = await context.params;
    const viewer = await getCurrentUser();
    const rows = await sql`SELECT p.id, p.username, p.display_name, p.bio, p.avatar_url, p.is_private, p.location, p.created_at, p.last_active_at,
      COALESCE(us.activity_status,true) AS activity_status,COALESCE(us.last_seen,true) AS show_last_seen,
      (SELECT count(*)::int FROM posts po WHERE po.author_id = p.id AND po.visibility = 'public') AS posts_count,
      (SELECT count(*)::int FROM follows f WHERE f.following_id = p.id) AS followers_count,
      (SELECT count(*)::int FROM follows f WHERE f.follower_id = p.id) AS following_count,
      EXISTS(SELECT 1 FROM follows f WHERE f.follower_id = ${viewer?.id ?? ""} AND f.following_id = p.id) AS following,
      EXISTS(SELECT 1 FROM follow_requests fr WHERE fr.requester_id = ${viewer?.id ?? ""} AND fr.target_id = p.id) AS follow_requested,
      EXISTS(SELECT 1 FROM user_blocks b WHERE b.blocker_id=${viewer?.id ?? ""} AND b.blocked_id=p.id) AS blocked_by_me,
      EXISTS(SELECT 1 FROM user_blocks b WHERE b.blocker_id=p.id AND b.blocked_id=${viewer?.id ?? ""}) AS blocked_me
      FROM profiles p LEFT JOIN user_settings us ON us.user_id=p.id WHERE lower(p.username) = lower(${username}) LIMIT 1`;
    if (!rows.length) return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    const profile = rows[0];
    const isOwner = viewer?.id === profile.id;
    const canView = !profile.blocked_by_me && !profile.blocked_me && (!profile.is_private || isOwner || Boolean(profile.following));
    const posts = canView ? await sql`SELECT id, body, media_url, media_type, created_at,
      (SELECT count(*)::int FROM likes l WHERE l.post_id = p.id) AS likes,
      (SELECT count(*)::int FROM comments c WHERE c.post_id = p.id) AS comments
      FROM posts p WHERE author_id = ${profile.id} AND visibility = 'public'
      ORDER BY created_at DESC LIMIT 50` : [];
    return NextResponse.json({ profile, posts, is_owner: isOwner, can_view_posts: canView });
  } catch (error) {
    console.error("PICCO profile load failed", error);
    return NextResponse.json({ error: "Could not load this profile." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const viewer = await getCurrentUser();
    if (!viewer) return NextResponse.json({ error: "Sign in to edit your profile." }, { status: 401 });
    const { username } = await context.params;
    if (viewer.username.toLowerCase() !== username.toLowerCase()) return NextResponse.json({ error: "You can only edit your own profile." }, { status: 403 });
    const body = await request.json();
    const displayName = String(body.display_name ?? "").trim();
    const bio = String(body.bio ?? "").trim();
    const avatarUrl = body.avatar_url === undefined ? undefined : body.avatar_url ? String(body.avatar_url) : null;
    const accountType = ["personal","creator","business"].includes(body.account_type) ? body.account_type : undefined;
    const location = String(body.location ?? "").trim().slice(0,100);
    if (!displayName || displayName.length > 60 || bio.length > 160) return NextResponse.json({ error: "Display name is required (max 60 characters); bio must be 160 characters or fewer." }, { status: 400 });
    if (avatarUrl) { try { const parsed=new URL(avatarUrl); if(parsed.protocol!=="https:"||!parsed.hostname.endsWith(".public.blob.vercel-storage.com")) return NextResponse.json({error:"Profile photos must be uploaded to PICCO storage."},{status:400}); } catch { return NextResponse.json({error:"Invalid profile photo URL."},{status:400}); } }
    const rows = await sql`UPDATE profiles SET display_name = ${displayName}, bio = ${bio || null},
      avatar_url = COALESCE(${avatarUrl === undefined ? null : avatarUrl},avatar_url),
      account_type = COALESCE(${accountType ?? null},account_type), location = ${location || null}, updated_at = now()
      WHERE id = ${viewer.id} RETURNING id, username, display_name, bio, avatar_url, is_private, account_type, location`;
    return NextResponse.json({ profile: rows[0] });
  } catch (error) {
    console.error("PICCO profile update failed", error);
    return NextResponse.json({ error: "Could not update your profile." }, { status: 500 });
  }
}
