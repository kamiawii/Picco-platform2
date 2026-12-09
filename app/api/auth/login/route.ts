import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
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
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254 || password.length > 200)
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    const emailHash = createHash("sha256").update(email).digest("hex");
    await sql`INSERT INTO login_rate_limits(email_hash) VALUES(${emailHash}) ON CONFLICT(email_hash) DO NOTHING`;
    let limits = await sql`SELECT attempts,window_started_at,locked_until FROM login_rate_limits WHERE email_hash=${emailHash} LIMIT 1`;
    if (limits[0]?.locked_until && new Date(limits[0].locked_until).getTime() > Date.now())
      return NextResponse.json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, { status: 429 });
    if (limits[0] && new Date(limits[0].window_started_at).getTime() < Date.now() - 15*60*1000) {
      await sql`UPDATE login_rate_limits SET attempts=0,window_started_at=now(),locked_until=NULL WHERE email_hash=${emailHash}`;
    }
    const rows = await sql`SELECT u.id, u.email, u.password_hash, p.username, p.display_name
      FROM users u JOIN profiles p ON p.id = u.id WHERE u.email = ${email} LIMIT 1`;
    const user = rows[0];
    if (!user || !(await verifyPassword(password, String(user.password_hash)))) {
      await sql`UPDATE login_rate_limits SET attempts=attempts+1,
        locked_until=CASE WHEN attempts+1>=8 THEN now()+interval '15 minutes' ELSE locked_until END
        WHERE email_hash=${emailHash}`;
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    await sql`DELETE FROM login_rate_limits WHERE email_hash=${emailHash}`;
    await createSession(String(user.id));
    return NextResponse.json({ user: { id: user.id, email: user.email, username: user.username, displayName: user.display_name } });
  } catch (error) {
    console.error("PICCO login failed", error);
    return NextResponse.json({ error: "Could not sign in right now." }, { status: 500 });
  }
}