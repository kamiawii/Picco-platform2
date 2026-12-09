import { NextRequest,NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to view notifications."},{status:401});
  const rows=await sql`SELECT n.id,n.kind,n.entity_id,n.message,n.is_read,n.created_at,
    p.username AS actor_username,p.display_name AS actor_display_name,p.avatar_url AS actor_avatar
    FROM notifications n LEFT JOIN profiles p ON p.id=n.actor_id
    WHERE n.recipient_id=${user.id} ORDER BY n.created_at DESC LIMIT 100`;
  const unread=await sql`SELECT count(*)::int AS count FROM notifications WHERE recipient_id=${user.id} AND is_read=false`;
  return NextResponse.json({notifications:rows,unread:Number(unread[0]?.count??0)});
 }catch(e){console.error("PICCO notifications load failed",e);return NextResponse.json({error:"Could not load notifications."},{status:500});}
}
export async function PATCH(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to update notifications."},{status:401});
  const body=await request.json();
  if(body.id){await sql`UPDATE notifications SET is_read=true WHERE id=${String(body.id)} AND recipient_id=${user.id}`;}
  else {await sql`UPDATE notifications SET is_read=true WHERE recipient_id=${user.id}`;}
  return NextResponse.json({updated:true});
 }catch(e){console.error("PICCO notifications update failed",e);return NextResponse.json({error:"Could not update notifications."},{status:500});}
}
