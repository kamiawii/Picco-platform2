import {NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to view blocked accounts."},{status:401});
 const rows=await sql`SELECT p.username,p.display_name,p.avatar_url,b.created_at FROM user_blocks b JOIN profiles p ON p.id=b.blocked_id WHERE b.blocker_id=${user.id} ORDER BY b.created_at DESC`;
 return NextResponse.json({blocked:rows});}
 catch(e){console.error("PICCO blocks load failed",e);return NextResponse.json({error:"Could not load blocked accounts."},{status:500});}
}
