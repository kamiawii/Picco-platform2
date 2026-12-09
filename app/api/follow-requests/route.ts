import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to view follow requests."},{status:401});
 const rows=await sql`SELECT fr.created_at,p.username,p.display_name,p.avatar_url FROM follow_requests fr JOIN profiles p ON p.id=fr.requester_id WHERE fr.target_id=${user.id} ORDER BY fr.created_at DESC LIMIT 100`;
 return NextResponse.json({requests:rows});}
 catch(e){console.error("PICCO follow requests failed",e);return NextResponse.json({error:"Could not load follow requests."},{status:500});}
}
export async function PATCH(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to manage follow requests."},{status:401});
 const body=await request.json();const username=String(body.username??"").toLowerCase();const action=body.action;
 if(!["accept","reject"].includes(action))return NextResponse.json({error:"Choose accept or reject."},{status:400});
 const rows=await sql`SELECT p.id,p.username FROM follow_requests fr JOIN profiles p ON p.id=fr.requester_id WHERE fr.target_id=${user.id} AND lower(p.username)=${username} LIMIT 1`;
 if(!rows.length)return NextResponse.json({error:"Follow request not found."},{status:404});
 if(action==="accept"){
  await sql`INSERT INTO follows(follower_id,following_id) VALUES(${rows[0].id},${user.id}) ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO notifications(recipient_id,actor_id,kind,entity_id,message) VALUES(${rows[0].id},${user.id},'follow_accepted',${user.id},'Your follow request was accepted')`;
 }
 await sql`DELETE FROM follow_requests WHERE requester_id=${rows[0].id} AND target_id=${user.id}`;
 return NextResponse.json({updated:true,action});
 }catch(e){console.error("PICCO follow request update failed",e);return NextResponse.json({error:"Could not update follow request."},{status:500});}
}
