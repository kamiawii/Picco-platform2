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
    const rows = await sql`SELECT p.id, p.body, p.media_url, p.media_type, p.duration_seconds, p.created_at,
      pr.username, pr.display_name, pr.avatar_url,
      (SELECT count(*)::int FROM likes l WHERE l.post_id = p.id) AS likes,
      (SELECT count(*)::int FROM comments c WHERE c.post_id = p.id) AS comments,
      EXISTS(SELECT 1 FROM likes mine WHERE mine.post_id = p.id AND mine.user_id = ${user?.id ?? ""}) AS liked_by_me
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
    const mediaUrl = body.media_url ? String(body.media_url) : null;
    const mediaType = body.media_type === "video" ? "video" : body.media_type === "image" ? "image" : null;
    const durationSeconds = Number.isFinite(Number(body.duration_seconds)) ? Math.round(Number(body.duration_seconds)) : null;
    if (mediaType === "video" && durationSeconds !== null && (durationSeconds < 1 || durationSeconds > 600)) {
      return NextResponse.json({ error: "PICCO Shorts videos must be 10 minutes or shorter." }, { status: 400 });
    }
    if ((!text && !mediaUrl) || text.length > 5000) {
      return NextResponse.json({ error: "Add text or media. Text must be 5,000 characters or fewer." }, { status: 400 });
    }
    if (mediaUrl) {
      let parsed: URL;
      try { parsed = new URL(mediaUrl); } catch { return NextResponse.json({ error: "Invalid media URL." }, { status: 400 }); }
      if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".public.blob.vercel-storage.com") || !mediaType) {
        return NextResponse.json({ error: "Media must be uploaded to PICCO storage first." }, { status: 400 });
      }
    }

    const rows = await sql`INSERT INTO posts (author_id, body, media_url, media_type, duration_seconds, visibility)
      VALUES (${user.id}, ${text}, ${mediaUrl}, ${mediaType}, ${durationSeconds}, 'public')
      RETURNING id, body, media_url, media_type, duration_seconds, created_at`;
    const post = rows[0];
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
