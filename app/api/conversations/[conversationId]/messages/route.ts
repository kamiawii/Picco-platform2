import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context={params:Promise<{conversationId:string}>};
const valid=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export async function GET(_request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Sign in to view messages."},{status:401});
  const {conversationId}=await context.params; if(!valid(conversationId))return NextResponse.json({error:"Invalid conversation."},{status:400});
  const member=await sql`SELECT 1 FROM conversation_members WHERE conversation_id=${conversationId} AND user_id=${user.id}`;
  if(!member.length)return NextResponse.json({error:"Conversation not found."},{status:404});
  await sql`DELETE FROM messages WHERE conversation_id=${conversationId} AND expires_at IS NOT NULL AND expires_at<=now()`;
  const rows=await sql`SELECT m.id,m.body,m.media_url,m.media_type,m.expires_at,m.created_at,m.sender_id,p.username,p.display_name,p.avatar_url,
    (SELECT json_agg(json_build_object('reaction',mr.reaction,'count',mr.count)) FROM
      (SELECT reaction,count(*)::int AS count FROM message_reactions WHERE message_id=m.id GROUP BY reaction) mr) AS reactions,
    (SELECT reaction FROM message_reactions WHERE message_id=m.id AND user_id=${user.id} LIMIT 1) AS my_reaction
    FROM messages m JOIN profiles p ON p.id=m.sender_id
    WHERE m.conversation_id=${conversationId} AND m.deleted_at IS NULL
    ORDER BY m.created_at ASC LIMIT 200`;
  const readPref=await sql`SELECT read_receipts FROM user_settings WHERE user_id=${user.id}`;
  if(readPref[0]?.read_receipts!==false) await sql`UPDATE conversation_members SET last_read_at=now() WHERE conversation_id=${conversationId} AND user_id=${user.id}`;
  return NextResponse.json({messages:rows});
 }catch(e){console.error("PICCO messages load failed",e);return NextResponse.json({error:"Could not load this conversation."},{status:500});}
}

export async function POST(request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Sign in to send messages."},{status:401});
  const {conversationId}=await context.params;if(!valid(conversationId))return NextResponse.json({error:"Invalid conversation."},{status:400});
  const body=await request.json();const text=String(body.text??"").trim();const mediaUrl=body.media_url?String(body.media_url):null;const mediaType=["audio","image","video","file"].includes(body.media_type)?body.media_type:null;
  const expiry=Number(body.expire_after??0);const expiresAt=[0,3600,86400,604800].includes(expiry)&&expiry>0?new Date(Date.now()+expiry*1000):null;
  if((!text&&!mediaUrl)||text.length>5000)return NextResponse.json({error:"Add text or an audio attachment. Text must be 5,000 characters or fewer."},{status:400});
  if(mediaUrl){let parsed:URL;try{parsed=new URL(mediaUrl)}catch{return NextResponse.json({error:"Invalid attachment."},{status:400})}
   if(parsed.protocol!=="https:"||!parsed.hostname.endsWith(".public.blob.vercel-storage.com")||!mediaType)return NextResponse.json({error:"Upload attachments to PICCO storage first."},{status:400});}
  const members=await sql`SELECT user_id FROM conversation_members WHERE conversation_id=${conversationId}`;
  if(!members.some((m:any)=>m.user_id===user.id))return NextResponse.json({error:"Conversation not found."},{status:404});
  const others=members.filter((m:any)=>m.user_id!==user.id).map((m:any)=>m.user_id);
  const blocked=await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=ANY(${others})) OR (blocked_id=${user.id} AND blocker_id=ANY(${others})) LIMIT 1`;
  if(blocked.length)return NextResponse.json({error:"Message could not be sent because of a block setting."},{status:403});
  for (const recipientId of others) {
    const pref = await sql`SELECT allow_messages FROM user_settings WHERE user_id=${recipientId}`;
    const mode = pref[0]?.allow_messages ?? "everyone";
    if (mode === "none") return NextResponse.json({error:"A participant does not accept messages."},{status:403});
    if (mode === "following") {
      const allowed = await sql`SELECT 1 FROM follows WHERE follower_id=${recipientId} AND following_id=${user.id}`;
      if (!allowed.length) return NextResponse.json({error:"A participant only accepts messages from accounts they follow."},{status:403});
    }
  }
  const rows=await sql`INSERT INTO messages(conversation_id,sender_id,body,media_url,media_type,expires_at) VALUES(${conversationId},${user.id},${text},${mediaUrl},${mediaType},${expiresAt})
    RETURNING id,body,media_url,media_type,expires_at,created_at,sender_id`;
  await sql`UPDATE conversations SET updated_at=now() WHERE id=${conversationId}`;
  await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message)
    SELECT user_id,${user.id},'message',${conversationId},${user.display_name || user.username || "Someone"} || ' sent you a message'
    FROM conversation_members WHERE conversation_id=${conversationId} AND user_id <> ${user.id}`;
  return NextResponse.json({message:{...rows[0],username:user.username,display_name:user.display_name,avatar_url:user.avatar_url}},{status:201});
 }catch(e){console.error("PICCO message send failed",e);return NextResponse.json({error:"Could not send your message."},{status:500});}
}
