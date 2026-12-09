import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to manage account deletion."},{status:401});
 const rows=await sql`SELECT deletion_requested_at,deletion_scheduled_at FROM users WHERE id=${user.id}`;
 return NextResponse.json({deletion:rows[0]??null});}
 catch(e){console.error("PICCO deletion status failed",e);return NextResponse.json({error:"Could not load deletion status."},{status:500});}
}
export async function DELETE(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to request account deletion."},{status:401});
 const rows=await sql`UPDATE users SET deletion_requested_at=now(),deletion_scheduled_at=now()+interval '30 days' WHERE id=${user.id} RETURNING deletion_requested_at,deletion_scheduled_at`;
 return NextResponse.json({deletion:rows[0],message:"Your account is scheduled for deletion in 30 days. Sign in and cancel before then to keep it."});}
 catch(e){console.error("PICCO deletion request failed",e);return NextResponse.json({error:"Could not schedule account deletion."},{status:500});}
}
export async function POST(){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to cancel account deletion."},{status:401});
 await sql`UPDATE users SET deletion_requested_at=NULL,deletion_scheduled_at=NULL WHERE id=${user.id}`;
 return NextResponse.json({cancelled:true,message:"Account deletion has been cancelled."});}
 catch(e){console.error("PICCO deletion cancel failed",e);return NextResponse.json({error:"Could not cancel account deletion."},{status:500});}
}
