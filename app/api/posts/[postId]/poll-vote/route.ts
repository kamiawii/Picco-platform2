import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{postId:string}>};
export async function POST(request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to vote."},{status:401});
  const {postId}=await context.params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId))return NextResponse.json({error:"Invalid post."},{status:400});
  const body=await request.json();const option=Number(body.option_index);
  const post=await sql`SELECT p.metadata,p.author_id,pr.is_private FROM posts p JOIN profiles pr ON pr.id=p.author_id WHERE p.id=${postId} AND p.post_type='poll' AND p.visibility='public' LIMIT 1`;
  if(!post.length)return NextResponse.json({error:"Poll not found."},{status:404});
  const options=Array.isArray(post[0].metadata?.options)?post[0].metadata.options:[];
  if(!Number.isInteger(option)||option<0||option>=options.length)return NextResponse.json({error:"Choose a valid poll option."},{status:400});
  if(post[0].is_private&&post[0].author_id!==user.id){const allowed=await sql`SELECT 1 FROM follows WHERE follower_id=${user.id} AND following_id=${post[0].author_id}`;if(!allowed.length)return NextResponse.json({error:"Follow this private account to vote."},{status:403});}
  const blocked=await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=${post[0].author_id}) OR (blocked_id=${user.id} AND blocker_id=${post[0].author_id})`;if(blocked.length)return NextResponse.json({error:"You cannot vote on this poll."},{status:403});
  await sql`INSERT INTO poll_votes(post_id,user_id,option_index) VALUES(${postId},${user.id},${option}) ON CONFLICT(post_id,user_id) DO UPDATE SET option_index=EXCLUDED.option_index,created_at=now()`;
  const counts=await sql`SELECT option_index,count(*)::int AS votes FROM poll_votes WHERE post_id=${postId} GROUP BY option_index`;
  const totals=options.map((_:string,i:number)=>Number(counts.find((r:any)=>r.option_index===i)?.votes??0));
  return NextResponse.json({option_index:option,counts:totals,total:totals.reduce((a:number,b:number)=>a+b,0)});
 }catch(e){console.error("PICCO poll vote failed",e);return NextResponse.json({error:"Could not record your vote."},{status:500});}
}
