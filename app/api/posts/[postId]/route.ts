import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{postId:string}>};
export async function GET(_request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();const {postId}=await context.params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId))return NextResponse.json({error:"Invalid post."},{status:400});
  const rows=await sql`SELECT p.id,p.body,p.media_url,p.media_type,p.duration_seconds,p.post_type,p.metadata,p.media_items,p.created_at,
   pr.id AS author_id,pr.username,pr.display_name,pr.avatar_url,pr.is_private,
   (SELECT count(*)::int FROM likes l WHERE l.post_id=p.id) AS likes,
   (SELECT count(*)::int FROM comments c WHERE c.post_id=p.id) AS comments,
   EXISTS(SELECT 1 FROM likes l WHERE l.post_id=p.id AND l.user_id=${user?.id??""}) AS liked_by_me
   FROM posts p JOIN profiles pr ON pr.id=p.author_id WHERE p.id=${postId} AND p.visibility='public' LIMIT 1`;
  if(!rows.length)return NextResponse.json({error:"Post not found."},{status:404});
  const post=rows[0];
  if(post.is_private&&post.author_id!==user?.id){const following=user?await sql`SELECT 1 FROM follows WHERE follower_id=${user.id} AND following_id=${post.author_id}`:[];if(!following.length)return NextResponse.json({error:"This post is only available to approved followers."},{status:403});}
  if(user){const blocked=await sql`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=${post.author_id}) OR (blocked_id=${user.id} AND blocker_id=${post.author_id})`;if(blocked.length)return NextResponse.json({error:"This post is unavailable."},{status:404});}
  return NextResponse.json({post});
 }catch(e){console.error("PICCO post detail failed",e);return NextResponse.json({error:"Could not load this post."},{status:500});}
}
async function ownedPost(postId:string,userId:string){
 if(!sql) return false;
 const rows=await sql`SELECT id FROM posts WHERE id=${postId} AND author_id=${userId} LIMIT 1`;
 return rows.length>0;
}
export async function PATCH(request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to edit posts."},{status:401});
 const {postId}=await context.params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId))return NextResponse.json({error:"Invalid post."},{status:400});
 if(!await ownedPost(postId,user.id))return NextResponse.json({error:"Post not found or not yours."},{status:404});
 const body=await request.json();const text=String(body.text??"").trim();if(text.length>5000)return NextResponse.json({error:"Post text must be 5,000 characters or fewer."},{status:400});
 const rows=await sql`UPDATE posts SET body=${text},updated_at=now() WHERE id=${postId} RETURNING id,body,updated_at`;
 return NextResponse.json({post:rows[0]});}
 catch(e){console.error("PICCO post edit failed",e);return NextResponse.json({error:"Could not update this post."},{status:500});}
}
export async function DELETE(_request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to delete posts."},{status:401});
 const {postId}=await context.params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId))return NextResponse.json({error:"Invalid post."},{status:400});
 const rows=await sql`DELETE FROM posts WHERE id=${postId} AND author_id=${user.id} RETURNING id`;
 if(!rows.length)return NextResponse.json({error:"Post not found or not yours."},{status:404});
 return NextResponse.json({deleted:true});}
 catch(e){console.error("PICCO post delete failed",e);return NextResponse.json({error:"Could not delete this post."},{status:500});}
}
