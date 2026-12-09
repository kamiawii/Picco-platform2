import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{postId:string}>};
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
