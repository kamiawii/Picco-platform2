import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();const params=new URL(request.url).searchParams;const q=(params.get("q")??"").trim().slice(0,80);const type=params.get("type")??"all";
  if(q.length<2)return NextResponse.json({people:[],posts:[],stories:[]});
  const pattern="%"+q.replace(/[%_\\]/g,"\\$&")+"%";
  const blockedIds=await sql`SELECT blocked_id AS id FROM user_blocks WHERE blocker_id=${user?.id??""} UNION SELECT blocker_id AS id FROM user_blocks WHERE blocked_id=${user?.id??""}`;
  const blocked=blockedIds.map((x:any)=>x.id);
  const people=type==="all"||type==="people"?await sql`SELECT id,username,display_name,bio,avatar_url FROM profiles
   WHERE (username ILIKE ${pattern} OR display_name ILIKE ${pattern}) AND id<>${user?.id??""}
   AND NOT(id=ANY(${blocked})) ORDER BY username LIMIT 15`:[];
  const posts=type==="all"||type==="posts"||type==="shorts"||type==="hashtags"||type==="music"?await sql`SELECT p.id,p.body,p.media_url,p.media_type,p.post_type,p.created_at,pr.username,pr.display_name,pr.avatar_url
   FROM posts p JOIN profiles pr ON pr.id=p.author_id
   WHERE p.visibility='public' AND p.body ILIKE ${pattern} AND NOT(p.author_id=ANY(${blocked}))
   AND (pr.is_private=false OR pr.id=${user?.id??""} OR EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=${user?.id??""} AND f.following_id=pr.id))
   AND (${type} <> 'shorts' OR p.media_type='video')
   AND (${type} <> 'music' OR p.post_type='music')
   ORDER BY p.created_at DESC LIMIT 20`:[];
  const places=type==="all"||type==="places"?await sql`SELECT id,username,display_name,location,avatar_url FROM profiles
   WHERE location ILIKE ${pattern} AND location IS NOT NULL AND id<>${user?.id??""}
   AND NOT(id=ANY(${blocked})) ORDER BY display_name LIMIT 15`:[];
  const stories=type==="all"||type==="stories"?await sql`SELECT s.id,s.media_url,s.media_type,s.caption,s.expires_at,pr.username,pr.display_name
   FROM stories s JOIN profiles pr ON pr.id=s.author_id WHERE s.expires_at>now() AND (s.caption ILIKE ${pattern} OR pr.username ILIKE ${pattern}) AND NOT(s.author_id=ANY(${blocked}))
   AND (pr.is_private=false OR pr.id=${user?.id??""} OR EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=${user?.id??""} AND f.following_id=pr.id)) ORDER BY s.created_at DESC LIMIT 15`:[];
  return NextResponse.json({people,posts,stories,places});
 }catch(e){console.error("PICCO search failed",e);return NextResponse.json({error:"Search is temporarily unavailable."},{status:500});}
}
