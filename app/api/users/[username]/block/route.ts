import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{username:string}>};
async function action(context:Context,blocked:boolean){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to manage blocked accounts."},{status:401});
  const {username}=await context.params;
  const target=await sql`SELECT id FROM profiles WHERE lower(username)=lower(${username}) LIMIT 1`;
  if(!target.length)return NextResponse.json({error:"Profile not found."},{status:404});
  if(target[0].id===user.id)return NextResponse.json({error:"You cannot block yourself."},{status:400});
  if(blocked){
   await sql`INSERT INTO user_blocks(blocker_id,blocked_id) VALUES(${user.id},${target[0].id}) ON CONFLICT DO NOTHING`;
   await sql`DELETE FROM follows WHERE (follower_id=${user.id} AND following_id=${target[0].id}) OR (follower_id=${target[0].id} AND following_id=${user.id})`;
   await sql`DELETE FROM follow_requests WHERE (requester_id=${user.id} AND target_id=${target[0].id}) OR (requester_id=${target[0].id} AND target_id=${user.id})`;
  }else await sql`DELETE FROM user_blocks WHERE blocker_id=${user.id} AND blocked_id=${target[0].id}`;
  return NextResponse.json({blocked});
 }catch(e){console.error("PICCO block action failed",e);return NextResponse.json({error:"Could not update block settings."},{status:500});}
}
export async function POST(_r:NextRequest,c:Context){return action(c,true)}
export async function DELETE(_r:NextRequest,c:Context){return action(c,false)}
