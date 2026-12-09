import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ postId: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const { postId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId)) {
      return NextResponse.json({ error: "Invalid post." }, { status: 400 });
    }
    const viewer = await getCurrentUser();
    const post = await sql`SELECT p.author_id,pr.is_private FROM posts p JOIN profiles pr ON pr.id=p.author_id WHERE p.id=${postId} LIMIT 1`;
    if (!post.length) return NextResponse.json({ error: "Post not found." }, { status: 404 });
    if (post[0].is_private && post[0].author_id !== viewer?.id) {
      const following = viewer ? await sql`SELECT 1 FROM follows WHERE follower_id=${viewer.id} AND following_id=${post[0].author_id}` : [];
      if (!following.length) return NextResponse.json({ error: "Follow this private account to view comments." }, { status: 403 });
    }
    if (viewer) {
      const blocked = await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${viewer.id} AND blocked_id=${post[0].author_id}) OR (blocked_id=${viewer.id} AND blocker_id=${post[0].author_id})`;
      if (blocked.length) return NextResponse.json({ error: "You cannot view this post." }, { status: 403 });
    }
    const rows = await sql`SELECT c.id, c.body, c.created_at, p.username, p.display_name, p.avatar_url
      FROM comments c JOIN profiles p ON p.id = c.author_id
      WHERE c.post_id = ${postId} ORDER BY c.created_at ASC LIMIT 100`;
    return NextResponse.json({ comments: rows });
  } catch (error) {
    console.error("PICCO comments load failed", error);
    return NextResponse.json({ error: "Could not load comments." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Sign in to comment." }, { status: 401 });
    const { postId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId)) {
      return NextResponse.json({ error: "Invalid post." }, { status: 400 });
    }
    const post = await sql`SELECT p.author_id,pr.is_private FROM posts p JOIN profiles pr ON pr.id=p.author_id WHERE p.id=${postId} LIMIT 1`;
    if (!post.length) return NextResponse.json({ error: "Post not found." }, { status: 404 });
    if (post[0].is_private && post[0].author_id !== user.id) {
      const following = await sql`SELECT 1 FROM follows WHERE follower_id=${user.id} AND following_id=${post[0].author_id}`;
      if (!following.length) return NextResponse.json({ error: "Follow this private account to comment." }, { status: 403 });
    }
    const blocked = await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=${post[0].author_id}) OR (blocked_id=${user.id} AND blocker_id=${post[0].author_id})`;
    if (blocked.length) return NextResponse.json({ error: "You cannot comment on this post." }, { status: 403 });
    const body = await request.json();
    const text = String(body.text ?? "").trim();
    if (!text || text.length > 2000) return NextResponse.json({ error: "Comments must contain 1–2,000 characters." }, { status: 400 });
    const rows = await sql`INSERT INTO comments (post_id, author_id, body)
      SELECT ${postId}, ${user.id}, ${text}
      WHERE EXISTS (SELECT 1 FROM posts WHERE id = ${postId})
      RETURNING id, body, created_at`;
    if (!rows.length) return NextResponse.json({ error: "Post not found." }, { status: 404 });
    await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
      SELECT author_id,${user.id},'comment',${postId},${user.display_name || user.username || "Someone"} || ' commented on your post'
      FROM posts WHERE id=${postId} AND author_id<>${user.id}`;
    const mentioned=[...text.matchAll(/@([a-z0-9_]{3,30})/gi)].map(match=>match[1].toLowerCase());
    if(mentioned.length){
      await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
        SELECT p.id,${user.id},'mention',${postId},${user.display_name || user.username || "Someone"} || ' mentioned you in a comment'
        FROM profiles p LEFT JOIN user_settings us ON us.user_id=p.id
        WHERE lower(p.username)=ANY(${mentioned}) AND p.id<>${user.id} AND COALESCE(us.allow_mentions,true)=true
          AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=p.id AND b.blocked_id=${user.id}) OR (b.blocked_id=p.id AND b.blocker_id=${user.id}))`;
    }
    return NextResponse.json({ comment: { ...rows[0], username: user.username, display_name: user.display_name, avatar_url: user.avatar_url } }, { status: 201 });
  } catch (error) {
    console.error("PICCO comment creation failed", error);
    return NextResponse.json({ error: "Could not publish your comment." }, { status: 500 });
  }
}
