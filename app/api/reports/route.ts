import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reasons=["spam","harassment","hate","violence","nudity","misinformation","scam","other"];
export async function POST(request:NextRequest){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to report content."},{status:401});
 const body=await request.json();const type=["post","comment","user","story"].includes(body.target_type)?body.target_type:null;const id=String(body.target_id??"");const reason=reasons.includes(body.reason)?body.reason:"other";const details=String(body.details??"").trim().slice(0,1000);
 if(!type||!id||id.length>1000)return NextResponse.json({error:"Choose valid content to report."},{status:400});
 if(type==="post"&&!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid post."},{status:400});
 if(type==="comment"&&!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid comment."},{status:400});
 const exists=type==="post"?await sql`SELECT 1 FROM posts WHERE id=${id}`:type==="comment"?await sql`SELECT 1 FROM comments WHERE id=${id}`:type==="story"?await sql`SELECT 1 FROM stories WHERE id=${id}`:await sql`SELECT 1 FROM profiles WHERE username=${id}`;
 if(!exists.length)return NextResponse.json({error:"Reported content not found."},{status:404});
 await sql`INSERT INTO content_reports(reporter_id,target_type,target_id,reason,details) VALUES(${user.id},${type},${id},${reason},${details||null})`;
 return NextResponse.json({reported:true},{status:201});
 }catch(e){console.error("PICCO report failed",e);return NextResponse.json({error:"Could not submit this report."},{status:500});}
}
