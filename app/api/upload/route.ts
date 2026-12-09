import { NextRequest, NextResponse } from "next/server";
import { handleUpload } from "@vercel/blob/client";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowed = ["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime"];

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Sign in before uploading media." }, { status: 401 });
    const body = await request.json();
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: allowed,
        maximumSizeInBytes: 100 * 1024 * 1024,
        tokenPayload: JSON.stringify({ userId: user.id }),
      }),
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = JSON.parse(tokenPayload || "{}");
        if (payload.userId !== user.id) throw new Error("Upload owner mismatch.");
        console.info("PICCO media uploaded", { pathname: blob.pathname, contentType: blob.contentType });
      },
    });
    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error("PICCO upload authorization failed", error);
    return NextResponse.json({ error: "Could not authorize this upload. Please try again." }, { status: 400 });
  }
}
