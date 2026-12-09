import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!sql) {
    return NextResponse.json(
      { status: "not_configured", message: "Database connection is not configured yet." },
      { status: 503 },
    );
  }

  try {
    await sql`select 1 as ok`;
    return NextResponse.json({ status: "connected" });
  } catch {
    return NextResponse.json(
      { status: "error", message: "Database connection failed. Check the server configuration." },
      { status: 503 },
    );
  }
}
