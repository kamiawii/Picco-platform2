import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ username: string }> };

async function followAction(context: Context, follow: boolean) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const viewer = await getCurrentUser();
    if (!viewer) return NextResponse.json({ error: "Sign in to follow people." }, { status: 401 });
    const { username } = await context.params;
    const target = await sql`SELECT id,is_private FROM profiles WHERE lower(username) = lower(${username}) LIMIT 1`;
    if (!target.length) return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    if (target[0].id === viewer.id) return NextResponse.json({ error: "You cannot follow yourself." }, { status: 400 });
    const blocked = await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${viewer.id} AND blocked_id=${target[0].id}) OR (blocked_id=${viewer.id} AND blocker_id=${target[0].id})`;
    if (blocked.length) return NextResponse.json({error:"You cannot follow an account involved in a block."},{status:403});
    let requested = false;
    if (follow && target[0].is_private) {
      await sql`INSERT INTO follow_requests(requester_id,target_id) VALUES(${viewer.id},${target[0].id}) ON CONFLICT DO NOTHING`;
      requested = true;
      await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
        VALUES(${target[0].id},${viewer.id},'follow_request',${viewer.id},${viewer.display_name || viewer.username || "Someone"} || ' requested to follow you')`;
    } else if (follow) {
      await sql`INSERT INTO follows (follower_id, following_id) VALUES (${viewer.id}, ${target[0].id}) ON CONFLICT DO NOTHING`;
      await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
        VALUES(${target[0].id},${viewer.id},'follow',${viewer.id},${viewer.display_name || viewer.username || "Someone"} || ' followed you')`;
    } else {
      await sql`DELETE FROM follows WHERE follower_id = ${viewer.id} AND following_id = ${target[0].id}`;
      await sql`DELETE FROM follow_requests WHERE requester_id=${viewer.id} AND target_id=${target[0].id}`;
    }
    const counts = await sql`SELECT count(*)::int AS followers FROM follows WHERE following_id = ${target[0].id}`;
    return NextResponse.json({ following: follow && !target[0].is_private, requested, followers: Number(counts[0]?.followers ?? 0) });
  } catch (error) {
    console.error("PICCO follow update failed", error);
    return NextResponse.json({ error: "Could not update follow status." }, { status: 500 });
  }
}
export async function POST(_request: NextRequest, context: Context) { return followAction(context, true); }
export async function DELETE(_request: NextRequest, context: Context) { return followAction(context, false); }
