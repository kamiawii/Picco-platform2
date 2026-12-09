import { NextRequest, NextResponse } from "next/server";
import { handleUpload } from "@vercel/blob/client";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowed = ["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime","audio/mpeg","audio/mp4","audio/wav","audio/ogg","audio/aac","application/pdf","text/plain","application/zip","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const isCompletion = body.type === "blob.upload-completed";
    const user = isCompletion ? null : await getCurrentUser();
    if (!isCompletion && !user) {
      return NextResponse.json({ error: "Sign in before uploading media." }, { status: 401 });
    }
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        if (!user) throw new Error("Authentication required.");
        if (!sql) throw new Error("Media storage database is unavailable.");
        const usage = await sql`SELECT count(*)::int AS uploads FROM media_uploads WHERE user_id=${user.id} AND created_at>now()-interval '24 hours'`;
        if (Number(usage[0]?.uploads ?? 0) >= 100) throw new Error("Daily upload limit reached. Try again tomorrow.");
        return {
          allowedContentTypes: allowed,
          maximumSizeInBytes: 100 * 1024 * 1024,
          tokenPayload: JSON.stringify({ userId: user.id }),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = JSON.parse(tokenPayload || "{}");
        if (!payload.userId || !sql) throw new Error("Upload owner or database missing.");
        const sizeBytes = Number((blob as unknown as {size?:number}).size ?? 0);
        await sql`INSERT INTO media_uploads(user_id,blob_url,content_type,size_bytes)
          VALUES(${payload.userId},${blob.url},${blob.contentType || "application/octet-stream"},${sizeBytes || null})
          ON CONFLICT(blob_url) DO NOTHING`;
        console.info("PICCO media uploaded", { pathname: blob.pathname, contentType: blob.contentType });
      },
    });
    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error("PICCO upload handler failed", error);
    return NextResponse.json({ error: "Could not process this upload. Please try again." }, { status: 400 });
  }
}
