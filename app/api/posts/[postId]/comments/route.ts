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
    return NextResponse.json({ comment: { ...rows[0], username: user.username, display_name: user.display_name, avatar_url: user.avatar_url } }, { status: 201 });
  } catch (error) {
    console.error("PICCO comment creation failed", error);
    return NextResponse.json({ error: "Could not publish your comment." }, { status: 500 });
  }
}
