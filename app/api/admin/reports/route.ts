import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statuses = ["open", "reviewing", "resolved", "dismissed"] as const;
type ReportStatus = (typeof statuses)[number];

async function adminGuard() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to access moderation." }, { status: 401 });

  const admins = (process.env.PICCO_ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  if (admins.length === 0) {
    return NextResponse.json({ error: "Moderation is not configured yet." }, { status: 503 });
  }
  if (!user.email || !admins.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: "You do not have permission to access moderation." }, { status: 403 });
  }
  return null;
}

export async function GET() {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  const denied = await adminGuard();
  if (denied) return denied;
  try {
    const reports = await sql`
      SELECT
        r.id,
        r.target_type,
        r.target_id,
        r.reason,
        r.details,
        r.status,
        r.created_at,
        reporter.username AS reporter_username,
        CASE r.target_type
          WHEN 'post' THEN (
            SELECT left(coalesce(p.body, ''), 500)
            FROM posts p WHERE p.id::text = r.target_id
          )
          WHEN 'comment' THEN (
            SELECT left(coalesce(c.body, ''), 500)
            FROM comments c WHERE c.id::text = r.target_id
          )
          WHEN 'story' THEN (
            SELECT left(coalesce(s.caption, ''), 500)
            FROM stories s WHERE s.id::text = r.target_id
          )
          WHEN 'user' THEN (
            SELECT coalesce(pr.display_name, '') || ' @' || pr.username
            FROM profiles pr WHERE pr.username = r.target_id
          )
          ELSE null
        END AS target_preview
      FROM content_reports r
      LEFT JOIN profiles reporter ON reporter.id = r.reporter_id
      ORDER BY
        CASE r.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END,
        r.created_at DESC
      LIMIT 100
    `;
    return NextResponse.json({ reports });
  } catch (error) {
    console.error("PICCO moderation list failed", error);
    return NextResponse.json({ error: "Could not load reports." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!sql) return NextResponse.json({ error: "Service temporarily unavailable." }, { status: 503 });
  const denied = await adminGuard();
  if (denied) return denied;
  try {
    const body = await request.json();
    const reportId = String(body.reportId ?? "");
    const status = String(body.status ?? "") as ReportStatus;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reportId)) {
      return NextResponse.json({ error: "Choose a valid report." }, { status: 400 });
    }
    if (!statuses.includes(status)) {
      return NextResponse.json({ error: "Choose a valid moderation status." }, { status: 400 });
    }
    const rows = await sql`
      UPDATE content_reports SET status = ${status}
      WHERE id = ${reportId}
      RETURNING id, status
    `;
    if (!rows.length) return NextResponse.json({ error: "Report not found." }, { status: 404 });
    return NextResponse.json({ report: rows[0] });
  } catch (error) {
    console.error("PICCO moderation update failed", error);
    return NextResponse.json({ error: "Could not update this report." }, { status: 500 });
  }
}
