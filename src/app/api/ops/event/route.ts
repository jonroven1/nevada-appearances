import { NextRequest, NextResponse } from "next/server";
import { verifyIdToken } from "@/lib/firebase/admin";
import {
  sendOpsEventEmail,
  type OpsEventType,
} from "@/lib/email";

const ALLOWED_TYPES: OpsEventType[] = [
  "appearance_created",
  "user_signup",
  "payment_made",
  "notification_sent",
];

/**
 * Authenticated fire-and-forget ops notices (e.g. onboarding signup).
 * Server-side paths (notify, Stripe webhook) call sendOpsEventEmail directly.
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = await verifyIdToken(authHeader.slice(7));
    const body = (await request.json()) as {
      type?: string;
      subject?: string;
      details?: Record<string, string | number | boolean | null | undefined>;
    };

    if (!body.type || !ALLOWED_TYPES.includes(body.type as OpsEventType)) {
      return NextResponse.json({ error: "Invalid event type." }, { status: 400 });
    }

    const subject =
      typeof body.subject === "string" && body.subject.trim()
        ? body.subject.trim().slice(0, 200)
        : `Ops: ${body.type}`;

    const details = body.details ?? {};
    const lines: Array<[string, string | number | boolean | null | undefined]> = [
      ["uid", decoded.uid],
      ["email", decoded.email ?? ""],
      ...Object.entries(details).map(
        ([key, value]) =>
          [key, value] as [string, string | number | boolean | null | undefined]
      ),
    ];

    const result = await sendOpsEventEmail({
      type: body.type as OpsEventType,
      subject,
      lines,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Ops event error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send ops event.",
      },
      { status: 500 }
    );
  }
}
