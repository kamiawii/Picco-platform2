import { NextRequest,NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function getSettings(userId:string){
 if(!sql) throw new Error("Database is not configured.");
 await sql`INSERT INTO user_settings(user_id) VALUES(${userId}) ON CONFLICT(user_id) DO NOTHING`;
 const rows=await sql`SELECT activity_status,last_seen,read_receipts,allow_tags,allow_mentions,allow_messages,allow_calls FROM user_settings WHERE user_id=${userId}`;
 return rows[0];
}
export async function GET(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to view settings."},{status:401});const settings=await getSettings(user.id);
 const profile=await sql`SELECT is_private FROM profiles WHERE id=${user.id}`;
 return NextResponse.json({settings:{...settings,is_private:Boolean(profile[0]?.is_private)}});}
 catch(e){console.error("PICCO settings load failed",e);return NextResponse.json({error:"Could not load settings."},{status:500});}
}
export async function PATCH(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to update settings."},{status:401});
  const body=await request.json();const current=await getSettings(user.id);
  const bool=(key:string)=>typeof body[key]==="boolean"?body[key]:current[key];
  const profilePrivate=typeof body.is_private==="boolean"?body.is_private:null;
  if(profilePrivate!==null) await sql`UPDATE profiles SET is_private=${profilePrivate},updated_at=now() WHERE id=${user.id}`;
  const messages=["everyone","following","none"].includes(body.allow_messages)?body.allow_messages:current.allow_messages;
  const calls=["everyone","following","none"].includes(body.allow_calls)?body.allow_calls:current.allow_calls;
  const rows=await sql`UPDATE user_settings SET activity_status=${bool("activity_status")},last_seen=${bool("last_seen")},
   read_receipts=${bool("read_receipts")},allow_tags=${bool("allow_tags")},allow_mentions=${bool("allow_mentions")},
   allow_messages=${messages},allow_calls=${calls},updated_at=now() WHERE user_id=${user.id}
   RETURNING activity_status,last_seen,read_receipts,allow_tags,allow_mentions,allow_messages,allow_calls`;
  return NextResponse.json({settings:{...rows[0],is_private:profilePrivate??Boolean((await sql`SELECT is_private FROM profiles WHERE id=${user.id}`)[0]?.is_private)}});
 }catch(e){console.error("PICCO settings update failed",e);return NextResponse.json({error:"Could not save settings."},{status:500});}
}
