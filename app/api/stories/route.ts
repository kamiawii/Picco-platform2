import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();
  const rows=await sql`SELECT s.id,s.media_url,s.media_type,s.caption,s.created_at,s.expires_at,
    p.username,p.display_name,p.avatar_url,
    EXISTS(SELECT 1 FROM story_views v WHERE v.story_id=s.id AND v.viewer_id=${user?.id??""}) AS viewed
    FROM stories s JOIN profiles p ON p.id=s.author_id
    WHERE s.expires_at>now()
      AND (s.author_id=${user?.id??""} OR NOT EXISTS(
        SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${user?.id??""} AND b.blocked_id=s.author_id)
        OR (b.blocked_id=${user?.id??""} AND b.blocker_id=s.author_id)))
      AND (p.is_private=false OR s.author_id=${user?.id??""} OR EXISTS(
        SELECT 1 FROM follows f WHERE f.follower_id=${user?.id??""} AND f.following_id=s.author_id))
    ORDER BY s.created_at DESC LIMIT 100`;
  return NextResponse.json({stories:rows});
 }catch(e){console.error("PICCO stories load failed",e);return NextResponse.json({error:"Could not load stories."},{status:500});}
}
export async function POST(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to post a story."},{status:401});
  const body=await request.json();const mediaUrl=String(body.media_url??"");const mediaType=body.media_type==="video"?"video":"image";const caption=String(body.caption??"").trim().slice(0,300);
  let parsed:URL;try{parsed=new URL(mediaUrl)}catch{return NextResponse.json({error:"Upload a photo or video first."},{status:400})}
  if(parsed.protocol!=="https:"||!parsed.hostname.endsWith(".public.blob.vercel-storage.com"))return NextResponse.json({error:"Story media must be uploaded to PICCO storage."},{status:400});
  const rows=await sql`INSERT INTO stories(author_id,media_url,media_type,caption) VALUES(${user.id},${mediaUrl},${mediaType},${caption}) RETURNING id,media_url,media_type,caption,created_at,expires_at`;
  return NextResponse.json({story:{...rows[0],username:user.username,display_name:user.display_name,avatar_url:user.avatar_url}},{status:201});
 }catch(e){console.error("PICCO story create failed",e);return NextResponse.json({error:"Could not publish your story."},{status:500});}
}
