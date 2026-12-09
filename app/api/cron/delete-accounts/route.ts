import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const auth=request.headers.get("authorization");
 if(!process.env.CRON_SECRET||auth!==`Bearer ${process.env.CRON_SECRET}`)return NextResponse.json({error:"Unauthorized."},{status:401});
 if(!sql)return NextResponse.json({error:"Database unavailable."},{status:503});
 try{
  const deleted=await sql`DELETE FROM users WHERE deletion_scheduled_at IS NOT NULL AND deletion_scheduled_at<=now() RETURNING id`;
  const expiredStories=await sql`DELETE FROM stories WHERE expires_at<=now() RETURNING id`;
  const expiredMessages=await sql`DELETE FROM messages WHERE expires_at IS NOT NULL AND expires_at<=now() RETURNING id`;
  const expiredSessions=await sql`DELETE FROM sessions WHERE expires_at<=now() RETURNING id`;
  return NextResponse.json({deleted_accounts:deleted.length,expired_stories:expiredStories.length,expired_messages:expiredMessages.length,expired_sessions:expiredSessions.length});
 }catch(e){console.error("PICCO deletion cron failed",e);return NextResponse.json({error:"Cleanup failed."},{status:500});}
}
