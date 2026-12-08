import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { runPayoutCron } from "@/lib/payout-cron";

function authorizeCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const auth = request.headers.get("Authorization");
  if (auth === `Bearer ${secret}`) return true;

  return request.headers.get("x-cron-secret") === secret;
}

/**
 * Hourly payout job — see runPayoutCron: 48h auto-release, Connect retries,
 * report reminders (24h / 72h after the hearing) and overdue escalation.
 * Call from Cloud Scheduler with Authorization: Bearer $CRON_SECRET.
 */
export async function POST(request: NextRequest) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await runPayoutCron(getAdminDb());
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error("Cron release-payouts error:", error);
    return NextResponse.json({ error: "Payout cron failed." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
