import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!email || !password) return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    const rows = await sql`SELECT u.id, u.email, u.password_hash, p.username, p.display_name
      FROM users u JOIN profiles p ON p.id = u.id WHERE u.email = ${email} LIMIT 1`;
    const user = rows[0];
    if (!user || !(await verifyPassword(password, String(user.password_hash))))
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    await createSession(String(user.id));
    return NextResponse.json({ user: { id: user.id, email: user.email, username: user.username, displayName: user.display_name } });
  } catch (error) {
    console.error("PICCO login failed", error);
    return NextResponse.json({ error: "Could not sign in right now." }, { status: 500 });
  }
}