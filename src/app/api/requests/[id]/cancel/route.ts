import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { isPlatformAdminToken } from "@/lib/admin";
import { expireRequestIfDue } from "@/lib/request-lifecycle";
import { isPastExpiry } from "@/lib/request-expiry";
import {
  CANCELLATION_TIER_LABELS,
  cancellationDeadlines,
  cancellationTierLabel,
  type CancellationTier,
} from "@/lib/cancellation-policy";
import {
  CancellationTierChangedError,
  cancelMatchedAppearanceRequest,
  MatchedCancelError,
  quoteMatchedCancellation,
} from "@/lib/matched-cancel";
import { toMillis } from "@/lib/payout-gating";

const TIERS = Object.keys(CANCELLATION_TIER_LABELS) as CancellationTier[];

async function authorize(request: NextRequest, firmId: unknown) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const decoded: DecodedIdToken = await verifyIdToken(authHeader.slice(7));
  const isOwner = firmId === decoded.uid;
  const isAdmin = isOwner ? false : await isPlatformAdminToken(decoded, getAdminDb());
  return { decoded, isOwner, isAdmin };
}

/** Quote: what cancelling a matched booking right now refunds and pays out. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getAdminDb();
  try {
    const snap = await db.collection("appearance_requests").doc(id).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    const data = snap.data()!;
    const auth = await authorize(request, data.firmId);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!auth.isOwner && !auth.isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (data.status !== "matched") {
      return NextResponse.json({ status: data.status, quote: null });
    }

    const adminFullRefund =
      auth.isAdmin && request.nextUrl.searchParams.get("fullRefund") === "true";
    const result = quoteMatchedCancellation(data, { adminFullRefund });
    if (!result.ok) {
      return NextResponse.json({ error: result.reason, code: result.code }, { status: 400 });
    }
    const hearingMs = toMillis(data.hearingDate)!;
    return NextResponse.json({
      status: data.status,
      quote: result.quote,
      tierLabel: cancellationTierLabel(result.quote.tier, data.appearanceType),
      deadlines: cancellationDeadlines({
        hearingMs,
        acceptedAtMs: toMillis(data.acceptedAt),
      }),
      hearingMs,
      appearanceType: data.appearanceType ?? "hearing",
      attorneyName: data.attorneyName ?? null,
      caseLabel: [data.caseNumber, data.caseName].filter(Boolean).join(" — ") || null,
    });
  } catch (error) {
    console.error("Cancel quote error:", error);
    return NextResponse.json({ error: "Failed to load cancellation terms." }, { status: 400 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getAdminDb();
  const requestRef = db.collection("appearance_requests").doc(id);

  try {
    const preview = await requestRef.get();
    if (!preview.exists) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    const data = preview.data()!;

    const auth = await authorize(request, data.firmId);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!auth.isOwner && !auth.isAdmin) {
      return NextResponse.json(
        { error: "Only the hiring firm can cancel this request." },
        { status: 403 }
      );
    }
    const { decoded } = auth;

    const body = (await request.json().catch(() => ({}))) as {
      expectedTier?: unknown;
      fullRefund?: unknown;
    };
    const expectedTier = TIERS.includes(body.expectedTier as CancellationTier)
      ? (body.expectedTier as CancellationTier)
      : undefined;

    if (data.status === "matched" || data.cancellation?.state === "pending") {
      try {
        const result = await cancelMatchedAppearanceRequest(db, id, {
          actor: auth.isOwner ? "firm" : "admin",
          actorUid: decoded.uid,
          adminFullRefund: auth.isAdmin && body.fullRefund === true,
          expectedTier,
        });
        return NextResponse.json({ success: true, ...result });
      } catch (error) {
        if (error instanceof CancellationTierChangedError) {
          return NextResponse.json(
            {
              error: error.message,
              code: "tier_changed",
              quote: error.quote,
              tierLabel: cancellationTierLabel(error.quote.tier, data.appearanceType),
            },
            { status: 409 }
          );
        }
        if (error instanceof MatchedCancelError) {
          return NextResponse.json({ error: error.message }, { status: error.status });
        }
        throw error;
      }
    }

    if (!auth.isOwner) {
      return NextResponse.json(
        { error: "Admins can only cancel matched appearances here." },
        { status: 400 }
      );
    }

    if (isPastExpiry({ status: data.status, expiresAt: data.expiresAt })) {
      await expireRequestIfDue(db, id);
      return NextResponse.json({
        success: true,
        status: "expired",
        message:
          "This request had already passed its deadline and was expired.",
      });
    }

    if (data.status === "cancelled") {
      return NextResponse.json({
        success: true,
        status: "cancelled",
        message: "This request is already cancelled.",
      });
    }

    if (data.status === "expired") {
      return NextResponse.json(
        { error: "This request has already expired." },
        { status: 400 }
      );
    }

    if (data.status !== "open") {
      return NextResponse.json(
        {
          error:
            data.status === "completed"
              ? "Completed appearances cannot be cancelled."
              : data.status === "processing"
                ? "Payment is still processing. Try again in a moment, or contact support."
                : "Only open or matched requests can be cancelled.",
        },
        { status: 400 }
      );
    }

    await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(requestRef);
      if (!snap.exists) {
        throw new Error("Request not found.");
      }

      const appearance = snap.data()!;
      if (appearance.firmId !== decoded.uid) {
        throw new Error("Only the hiring firm can cancel this request.");
      }
      if (appearance.status !== "open") {
        throw new Error(
          appearance.status === "cancelled"
            ? "This request is already cancelled."
            : "Only open requests can be cancelled without a refund."
        );
      }

      transaction.update(requestRef, {
        status: "cancelled",
        cancelledAt: FieldValue.serverTimestamp(),
        cancelReason: "firm_cancelled_open",
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    return NextResponse.json({ success: true, status: "cancelled" });
  } catch (error) {
    console.error("Cancel request error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to cancel request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
