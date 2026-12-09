import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const username = String(body.username ?? "").trim().toLowerCase();
    const displayName = String(body.displayName ?? "").trim();
    const password = String(body.password ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    if (!/^[a-z0-9_]{3,30}$/.test(username))
      return NextResponse.json({ error: "Username must be 3–30 characters: letters, numbers or underscores." }, { status: 400 });
    if (displayName.length < 1 || displayName.length > 60)
      return NextResponse.json({ error: "Display name must be 1–60 characters." }, { status: 400 });
    if (password.length < 12 || password.length > 200)
      return NextResponse.json({ error: "Use a password between 12 and 200 characters." }, { status: 400 });

    const existing = await sql`SELECT id FROM users WHERE email = ${email} UNION ALL SELECT id FROM profiles WHERE username = ${username} LIMIT 1`;
    if (existing.length) return NextResponse.json({ error: "That email or username is already in use." }, { status: 409 });

    const id = randomUUID();
    const passwordHash = await hashPassword(password);
    await sql`INSERT INTO users (id, email, password_hash) VALUES (${id}, ${email}, ${passwordHash})`;
    await sql`INSERT INTO profiles (id, username, display_name) VALUES (${id}, ${username}, ${displayName})`;
    await createSession(id);
    return NextResponse.json({ user: { id, email, username, displayName } }, { status: 201 });
  } catch (error) {
    console.error("PICCO registration failed", error);
    return NextResponse.json({ error: "Could not create the account. Check your details and try again." }, { status: 500 });
  }
}