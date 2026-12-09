import {NextRequest,NextResponse} from "next/server";
import {sql} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{conversationId:string;messageId:string}>};
const reactions=["❤️","😂","👍","😮","😢","🔥"];
async function authorize(conversationId:string,messageId:string,userId:string){
 if(!sql) return false;
 const rows=await sql`SELECT 1 FROM conversation_members cm JOIN messages m ON m.conversation_id=cm.conversation_id
 WHERE cm.conversation_id=${conversationId} AND m.id=${messageId} AND cm.user_id=${userId} LIMIT 1`;
 return rows.length>0;
}
export async function POST(request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to react."},{status:401});
 const {conversationId,messageId}=await context.params;const body=await request.json();const reaction=String(body.reaction??"");
 if(!reactions.includes(reaction))return NextResponse.json({error:"Choose a supported reaction."},{status:400});
 if(!await authorize(conversationId,messageId,user.id))return NextResponse.json({error:"Message not found."},{status:404});
 await sql`DELETE FROM message_reactions WHERE message_id=${messageId} AND user_id=${user.id}`;
 await sql`INSERT INTO message_reactions(message_id,user_id,reaction) VALUES(${messageId},${user.id},${reaction})`;
 return NextResponse.json({reaction});
 }catch(e){console.error("PICCO reaction failed",e);return NextResponse.json({error:"Could not add reaction."},{status:500});}
}
export async function DELETE(_request:NextRequest,context:Context){
 if(!sql)return NextResponse.json({error:"Service temporarily unavailable."},{status:503});
 try{const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in to remove reactions."},{status:401});
 const {conversationId,messageId}=await context.params;if(!await authorize(conversationId,messageId,user.id))return NextResponse.json({error:"Message not found."},{status:404});
 await sql`DELETE FROM message_reactions WHERE message_id=${messageId} AND user_id=${user.id}`;
 return NextResponse.json({reaction:null});
 }catch(e){console.error("PICCO reaction removal failed",e);return NextResponse.json({error:"Could not remove reaction."},{status:500});}
}
