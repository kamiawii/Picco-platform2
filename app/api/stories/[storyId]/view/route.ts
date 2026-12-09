import { NextRequest,NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{storyId:string}>};
export async function POST(_request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to view stories."},{status:401});
  const {storyId}=await context.params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(storyId))return NextResponse.json({error:"Invalid story."},{status:400});
  const result=await sql`INSERT INTO story_views(story_id,viewer_id) SELECT id,${user.id} FROM stories WHERE id=${storyId} AND expires_at>now() AND author_id<>${user.id} ON CONFLICT DO NOTHING RETURNING story_id`;
  return NextResponse.json({viewed:true,new_view:Boolean(result.length)});
 }catch(e){console.error("PICCO story view failed",e);return NextResponse.json({error:"Could not record story view."},{status:500});}
}
