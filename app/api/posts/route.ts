import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const user = await getCurrentUser();
    const shortsOnly = new URL(request.url).searchParams.get("type") === "shorts";
    const rows = await sql`SELECT p.id, p.body, p.media_url, p.media_type, p.duration_seconds, p.post_type, p.metadata, p.media_items, p.created_at,
      pr.username, pr.display_name, pr.avatar_url,
      (SELECT count(*)::int FROM likes l WHERE l.post_id = p.id) AS likes,
      (SELECT count(*)::int FROM comments c WHERE c.post_id = p.id) AS comments,
      EXISTS(SELECT 1 FROM likes mine WHERE mine.post_id = p.id AND mine.user_id = ${user?.id ?? ""}) AS liked_by_me,
      (SELECT option_index FROM poll_votes pv WHERE pv.post_id=p.id AND pv.user_id=${user?.id ?? ""} LIMIT 1) AS my_poll_vote,
      COALESCE((SELECT json_agg(json_build_object('option_index',pc.option_index,'votes',pc.votes)) FROM
        (SELECT option_index,count(*)::int AS votes FROM poll_votes WHERE post_id=p.id GROUP BY option_index) pc),'[]'::json) AS poll_counts
      FROM posts p
      JOIN profiles pr ON pr.id = p.author_id
      WHERE p.visibility = 'public'
        AND (pr.is_private = false OR pr.id = ${user?.id ?? ""} OR EXISTS(
          SELECT 1 FROM follows f WHERE f.follower_id=${user?.id ?? ""} AND f.following_id=pr.id))
        AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE
          (b.blocker_id=${user?.id ?? ""} AND b.blocked_id=pr.id) OR
          (b.blocked_id=${user?.id ?? ""} AND b.blocker_id=pr.id))
        AND (NOT ${shortsOnly} OR (p.media_type='video' AND COALESCE(p.duration_seconds,0)<=600))
      ORDER BY p.created_at DESC
      LIMIT 50`;
    return NextResponse.json({ posts: rows });
  } catch (error) {
    console.error("PICCO feed load failed", error);
    return NextResponse.json({ error: "Could not load the feed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Sign in to publish a post." }, { status: 401 });

    const body = await request.json();
    const text = String(body.text ?? "").trim();
    const taggedUsernames = Array.isArray(body.tagged_usernames) ? [...new Set(body.tagged_usernames.map((v:unknown)=>String(v).trim().toLowerCase()).filter(Boolean))].slice(0,10) : [];
    if(taggedUsernames.length){
      const tagSettings=await sql`SELECT allow_tags FROM user_settings WHERE user_id=${user.id}`;
      if(tagSettings[0]?.allow_tags===false)return NextResponse.json({error:"You have disabled tagging in your privacy settings."},{status:403});
      const tagTargets=await sql`SELECT id FROM profiles WHERE lower(username)=ANY(${taggedUsernames}) AND id<>${user.id}`;
      if(tagTargets.length!==taggedUsernames.length)return NextResponse.json({error:"One or more tagged usernames could not be found."},{status:404});
      const blockedTags=await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=ANY(${tagTargets.map((p:any)=>p.id)})) OR (blocked_id=${user.id} AND blocker_id=ANY(${tagTargets.map((p:any)=>p.id)})) LIMIT 1`;
      if(blockedTags.length)return NextResponse.json({error:"You cannot tag an account that is blocked."},{status:403});
    }
    const mediaUrl = body.media_url ? String(body.media_url) : null;
    const mediaType = body.media_type === "video" ? "video" : body.media_type === "image" ? "image" : body.media_type === "audio" ? "audio" : null;
    const allowedTypes = ["text","photo","video","carousel","poll","music","location"];
    const postType = allowedTypes.includes(body.post_type) ? body.post_type : mediaType === "video" ? "video" : mediaType === "image" ? "photo" : "text";
    let mediaItems: string[] | null = Array.isArray(body.media_items) ? body.media_items.map((v:unknown)=>String(v)) : null;
    if (postType === "carousel") {
      if (!mediaItems || mediaItems.length < 2 || mediaItems.length > 10) return NextResponse.json({error:"Carousels need 2–10 photos."},{status:400});
      for (const item of mediaItems) {
        try { const parsed = new URL(item); if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".public.blob.vercel-storage.com")) throw new Error(); }
        catch { return NextResponse.json({error:"Every carousel photo must be uploaded to PICCO storage."},{status:400}); }
      }
    } else mediaItems = null;
    let metadata: Record<string, unknown> | null = body.metadata && typeof body.metadata === "object" ? body.metadata : null;
    if (postType === "poll") {
      const options = Array.isArray(metadata?.options) ? metadata.options.map((v) => String(v).trim()).filter(Boolean) : [];
      if (options.length < 2 || options.length > 4 || options.some((v) => v.length > 80)) {
        return NextResponse.json({ error: "Polls need 2–4 options, each 80 characters or fewer." }, { status: 400 });
      }
      metadata = { options };
    }
    if (postType === "location") {
      const location = String(metadata?.location ?? "").trim().slice(0,120);
      if (!location) return NextResponse.json({ error: "Add a location for this post." }, { status: 400 });
      metadata = { location };
    }
    if(taggedUsernames.length) metadata={...(metadata??{}),tagged_usernames:taggedUsernames};
    const durationSeconds = body.duration_seconds == null ? null : Number.isFinite(Number(body.duration_seconds)) ? Math.round(Number(body.duration_seconds)) : null;
    if (mediaType === "video" && (durationSeconds === null || durationSeconds < 1 || durationSeconds > 600)) {
      return NextResponse.json({ error: "PICCO Shorts videos must be 10 minutes or shorter." }, { status: 400 });
    }
    if ((!text && !mediaUrl && postType !== "poll" && postType !== "location") || text.length > 5000) {
      return NextResponse.json({ error: "Add text or media. Text must be 5,000 characters or fewer." }, { status: 400 });
    }
    if (mediaUrl) {
      let parsed: URL;
      try { parsed = new URL(mediaUrl); } catch { return NextResponse.json({ error: "Invalid media URL." }, { status: 400 }); }
      if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".public.blob.vercel-storage.com") || !mediaType) {
        return NextResponse.json({ error: "Media must be uploaded to PICCO storage first." }, { status: 400 });
      }
    }

    const rows = await sql`INSERT INTO posts (author_id, body, media_url, media_type, duration_seconds, post_type, metadata, media_items, visibility)
      VALUES (${user.id}, ${text}, ${mediaUrl}, ${mediaType}, ${durationSeconds}, ${postType}, ${metadata ? JSON.stringify(metadata) : null}::jsonb, ${mediaItems ? JSON.stringify(mediaItems) : null}::jsonb, 'public')
      RETURNING id, body, media_url, media_type, duration_seconds, post_type, metadata, media_items, created_at`;
    const post = rows[0];
    if(taggedUsernames.length){
      await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
        SELECT p.id,${user.id},'tag',${post.id},${user.display_name || user.username || "Someone"} || ' tagged you in a post'
        FROM profiles p WHERE lower(p.username)=ANY(${taggedUsernames})`;
    }
    const mentioned = [...text.matchAll(/@([a-z0-9_]{3,30})/gi)].map(match=>match[1].toLowerCase());
    if (mentioned.length) {
      await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
        SELECT p.id,${user.id},'mention',${post.id},${user.display_name || user.username || "Someone"} || ' mentioned you in a post'
        FROM profiles p LEFT JOIN user_settings us ON us.user_id=p.id
        WHERE lower(p.username)=ANY(${mentioned}) AND p.id<>${user.id} AND COALESCE(us.allow_mentions,true)=true
          AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=p.id AND b.blocked_id=${user.id}) OR (b.blocked_id=p.id AND b.blocker_id=${user.id}))`;
    }
    return NextResponse.json({
      post: {
        ...post,
        username: user.username,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        likes: 0,
        comments: 0,
      },
    }, { status: 201 });
  } catch (error) {
    console.error("PICCO post creation failed", error);
    return NextResponse.json({ error: "Could not publish your post. Please try again." }, { status: 500 });
  }
}
