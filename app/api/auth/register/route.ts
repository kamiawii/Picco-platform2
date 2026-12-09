import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  try {
    const secret = process.env.CRON_SECRET || process.env.AUTH_SECRET;
    if (!secret) {
      console.error("PICCO registration rate-limit secret is not configured");
      return NextResponse.json({ error: "Registration is temporarily unavailable." }, { status: 503 });
    }

    // Prefer Vercel's platform-forwarded address; never store the raw address.
    const forwarded = request.headers.get("x-vercel-forwarded-for")
      || request.headers.get("x-real-ip")
      || request.headers.get("x-forwarded-for")
      || "local-development";
    const clientAddress = forwarded.split(",")[0].trim().slice(0, 128);
    const addressHash = createHmac("sha256", secret).update(clientAddress).digest("hex");
    const rate = await sql`INSERT INTO registration_rate_limits (ip_hash, attempts, window_started_at)
      VALUES (${addressHash}, 1, now())
      ON CONFLICT (ip_hash) DO UPDATE SET
        attempts = CASE
          WHEN registration_rate_limits.window_started_at < now() - interval '1 hour' THEN 1
          ELSE registration_rate_limits.attempts + 1
        END,
        window_started_at = CASE
          WHEN registration_rate_limits.window_started_at < now() - interval '1 hour' THEN now()
          ELSE registration_rate_limits.window_started_at
        END,
        locked_until = CASE
          WHEN registration_rate_limits.window_started_at < now() - interval '1 hour' THEN NULL
          WHEN registration_rate_limits.attempts + 1 >= 6 THEN now() + interval '1 hour'
          ELSE registration_rate_limits.locked_until
        END
      RETURNING attempts, locked_until`;
    if (rate[0]?.locked_until && new Date(rate[0].locked_until).getTime() > Date.now()) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again in one hour." },
        { status: 429, headers: { "Retry-After": "3600" } }
      );
    }

    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const username = String(body.username ?? "").trim().toLowerCase();
    const displayName = String(body.displayName ?? "").trim();
    const password = String(body.password ?? "");
    const accountType = ["personal", "creator", "business"].includes(body.accountType) ? body.accountType : "personal";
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
    const created = await sql`WITH new_user AS (
      INSERT INTO users (id, email, password_hash) VALUES (${id}, ${email}, ${passwordHash}) RETURNING id
    ), new_profile AS (
      INSERT INTO profiles (id, username, display_name, account_type)
      SELECT id, ${username}, ${displayName}, ${accountType} FROM new_user RETURNING id
    ) SELECT id FROM new_profile`;
    if (!created.length) throw new Error("Account creation did not complete.");
    await createSession(id);
    return NextResponse.json({ user: { id, email, username, displayName } }, { status: 201 });
  } catch (error) {
    console.error("PICCO registration failed", error);
    return NextResponse.json({ error: "Could not create the account. Check your details and try again." }, { status: 500 });
  }
}
