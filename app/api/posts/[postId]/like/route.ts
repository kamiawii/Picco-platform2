import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ postId: string }> };

async function changeLike(request: NextRequest, context: RouteContext, liked: boolean) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Sign in to like posts." }, { status: 401 });
    const { postId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId)) {
      return NextResponse.json({ error: "Invalid post." }, { status: 400 });
    }

    const post = await sql`SELECT p.author_id,pr.is_private FROM posts p JOIN profiles pr ON pr.id=p.author_id WHERE p.id=${postId} LIMIT 1`;
    if (!post.length) return NextResponse.json({ error: "Post not found." }, { status: 404 });
    if (post[0].is_private && post[0].author_id !== user.id) {
      const following = await sql`SELECT 1 FROM follows WHERE follower_id=${user.id} AND following_id=${post[0].author_id}`;
      if (!following.length) return NextResponse.json({ error: "Follow this private account to interact with its posts." }, { status: 403 });
    }
    const blocked = await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=${post[0].author_id}) OR (blocked_id=${user.id} AND blocker_id=${post[0].author_id})`;
    if (blocked.length) return NextResponse.json({ error: "You cannot interact with this post." }, { status: 403 });

    if (liked) {
      const inserted = await sql`INSERT INTO likes (post_id, user_id)
        SELECT ${postId}, ${user.id}
        WHERE EXISTS (SELECT 1 FROM posts WHERE id = ${postId})
        ON CONFLICT (post_id, user_id) DO NOTHING RETURNING post_id`;
      const exists = await sql`SELECT 1 FROM posts WHERE id=${postId}`;
      if (!exists.length) return NextResponse.json({ error: "Post not found." }, { status: 404 });
      if (inserted.length) {
        await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
          SELECT author_id,${user.id},'like',${postId},${user.display_name || user.username || "Someone"} || ' liked your post'
          FROM posts WHERE id=${postId} AND author_id<>${user.id}`;
      }
    } else {
      await sql`DELETE FROM likes WHERE post_id = ${postId} AND user_id = ${user.id}`;
    }

    const rows = await sql`SELECT count(*)::int AS likes FROM likes WHERE post_id = ${postId}`;
    return NextResponse.json({ liked, likes: Number(rows[0]?.likes ?? 0) });
  } catch (error) {
    console.error("PICCO like update failed", error);
    return NextResponse.json({ error: "Could not update your like. Please try again." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  return changeLike(request, context, true);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return changeLike(request, context, false);
}
