import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!sql) return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({error:"Sign in to view messages."},{status:401});
    const rows = await sql`SELECT c.id, c.is_group, c.title, c.updated_at,
      (SELECT m.body FROM messages m WHERE m.conversation_id=c.id AND m.deleted_at IS NULL ORDER BY m.created_at DESC LIMIT 1) AS last_message,
      (SELECT m.created_at FROM messages m WHERE m.conversation_id=c.id AND m.deleted_at IS NULL ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
      (SELECT count(*)::int FROM messages m WHERE m.conversation_id=c.id AND m.sender_id <> ${user.id}
        AND m.created_at > COALESCE(cm.last_read_at,'epoch'::timestamptz)) AS unread_count,
      (SELECT json_agg(json_build_object('username',p.username,'display_name',p.display_name,'avatar_url',p.avatar_url))
        FROM conversation_members cm2 JOIN profiles p ON p.id=cm2.user_id
        WHERE cm2.conversation_id=c.id AND cm2.user_id <> ${user.id}) AS participants
      FROM conversation_members cm JOIN conversations c ON c.id=cm.conversation_id
      WHERE cm.user_id=${user.id}
      ORDER BY COALESCE((SELECT max(m.created_at) FROM messages m WHERE m.conversation_id=c.id),c.updated_at) DESC LIMIT 100`;
    return NextResponse.json({conversations:rows});
  } catch(e) { console.error("PICCO conversations failed",e); return NextResponse.json({error:"Could not load messages."},{status:500}); }
}

export async function POST(request:NextRequest) {
  if (!sql) return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
  try {
    const user=await getCurrentUser();
    if(!user) return NextResponse.json({error:"Sign in to start a conversation."},{status:401});
    const body=await request.json();
    const names=Array.isArray(body.usernames)?body.usernames.map((v:unknown)=>String(v).trim().toLowerCase()).filter(Boolean):[];
    const unique=[...new Set(names)].filter(n=>n!==user.username.toLowerCase()).slice(0,49);
    if(!unique.length) return NextResponse.json({error:"Add at least one other PICCO username."},{status:400});
    const targets=await sql`SELECT id,username FROM profiles WHERE lower(username)=ANY(${unique})`;
    if(targets.length!==unique.length) return NextResponse.json({error:"One or more usernames could not be found."},{status:404});
    const ids=targets.map((p:any)=>p.id);
    const blocked=await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=ANY(${ids})) OR (blocked_id=${user.id} AND blocker_id=ANY(${ids})) LIMIT 1`;
    if(blocked.length) return NextResponse.json({error:"A conversation cannot be started because of a block setting."},{status:403});
    for (const targetId of ids) {
      const pref = await sql`SELECT allow_messages FROM user_settings WHERE user_id=${targetId}`;
      const mode = pref[0]?.allow_messages ?? "everyone";
      if (mode === "none") return NextResponse.json({error:"One of these people does not accept new messages."},{status:403});
      if (mode === "following") {
        const allowed = await sql`SELECT 1 FROM follows WHERE follower_id=${targetId} AND following_id=${user.id}`;
        if (!allowed.length) return NextResponse.json({error:"One of these people only accepts messages from accounts they follow."},{status:403});
      }
    }
    const isGroup=ids.length>1;
    const title=String(body.title??"").trim().slice(0,80)||null;
    const created=await sql`INSERT INTO conversations (is_group,title,created_by) VALUES (${isGroup},${title},${user.id}) RETURNING id,is_group,title`;
    const conversation=created[0];
    await sql`INSERT INTO conversation_members (conversation_id,user_id) VALUES (${conversation.id},${user.id})`;
    for (const id of ids) {
      await sql`INSERT INTO conversation_members (conversation_id,user_id) VALUES (${conversation.id},${id}) ON CONFLICT DO NOTHING`;
    }
    return NextResponse.json({conversation},{status:201});
  } catch(e) { console.error("PICCO conversation create failed",e); return NextResponse.json({error:"Could not start this conversation."},{status:500}); }
}
