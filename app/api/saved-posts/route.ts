import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to view saved posts."},{status:401});
 const rows=await sql`SELECT p.id,p.body,p.media_url,p.media_type,p.created_at,pr.username,pr.display_name,pr.avatar_url
 FROM saved_posts s JOIN posts p ON p.id=s.post_id JOIN profiles pr ON pr.id=p.author_id
 WHERE s.user_id=${user.id}
 AND (pr.is_private=false OR pr.id=${user.id} OR EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=${user.id} AND f.following_id=pr.id))
 AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${user.id} AND b.blocked_id=pr.id) OR (b.blocked_id=${user.id} AND b.blocker_id=pr.id))
 ORDER BY s.created_at DESC LIMIT 100`;return NextResponse.json({posts:rows});}
 catch(e){console.error("PICCO saved posts failed",e);return NextResponse.json({error:"Could not load saved posts."},{status:500});}
}
export async function POST(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to save posts."},{status:401});
 const body=await request.json();const id=String(body.post_id??"");if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return NextResponse.json({error:"Invalid post."},{status:400});
 const rows=await sql`INSERT INTO saved_posts(user_id,post_id) SELECT ${user.id},id FROM posts WHERE id=${id} ON CONFLICT DO NOTHING RETURNING post_id`;
 if(!rows.length){const exists=await sql`SELECT 1 FROM posts WHERE id=${id}`;if(!exists.length)return NextResponse.json({error:"Post not found."},{status:404});}
 return NextResponse.json({saved:true});}
 catch(e){console.error("PICCO save post failed",e);return NextResponse.json({error:"Could not save this post."},{status:500});}
}
export async function DELETE(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to manage saved posts."},{status:401});
 const id=new URL(request.url).searchParams.get("post_id")??"";await sql`DELETE FROM saved_posts WHERE user_id=${user.id} AND post_id=${id}`;return NextResponse.json({saved:false});}
 catch(e){console.error("PICCO unsave post failed",e);return NextResponse.json({error:"Could not remove saved post."},{status:500});}
}
