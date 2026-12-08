import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  calculateFees,
  getNextBoostBudget,
  type PricingTier,
} from "@/lib/pricing";
import { isPastExpiry } from "@/lib/request-expiry";
import { expireRequestIfDue } from "@/lib/request-lifecycle";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = request.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const decoded = await verifyIdToken(token);
    const body = await request.json().catch(() => ({}));
    if (body.auto) {
      return NextResponse.json(
        { error: "Automatic price boosts are no longer supported." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const requestRef = db.collection("appearance_requests").doc(id);
    const requestSnap = await requestRef.get();

    if (!requestSnap.exists) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    const appearanceRequest = requestSnap.data()!;

    if (appearanceRequest.firmId !== decoded.uid) {
      return NextResponse.json({ error: "Only the hiring firm can boost this request." }, { status: 403 });
    }

    if (appearanceRequest.status !== "open") {
      return NextResponse.json({ error: "Only open requests can be boosted." }, { status: 400 });
    }

    if (
      isPastExpiry({
        status: appearanceRequest.status,
        expiresAt: appearanceRequest.expiresAt,
      })
    ) {
      await expireRequestIfDue(db, id);
      return NextResponse.json(
        { error: "This request has expired and can no longer be boosted." },
        { status: 400 }
      );
    }

    const currentBoostCount = (appearanceRequest.boostCount as number) ?? 0;
    const currentTier = appearanceRequest.pricingTier as PricingTier;

    const next = getNextBoostBudget({
      pricingTier: currentTier,
      budgetCents: appearanceRequest.budgetCents as number,
      recommendedBudgetCents: appearanceRequest.recommendedBudgetCents as number,
      betterOfferBudgetCents: appearanceRequest.betterOfferBudgetCents as number,
      boostCount: currentBoostCount,
    });
    const nextBudgetCents = next.budgetCents;
    const nextTier = next.tier;

    if (nextBudgetCents <= (appearanceRequest.budgetCents as number)) {
      return NextResponse.json({ error: "Offer is already at the maximum suggested level." }, { status: 400 });
    }

    const { platformFeeCents, cardProcessingFeeCents, totalCents } =
      calculateFees(nextBudgetCents);
    const boostCount = currentBoostCount + 1;

    await requestRef.update({
      budgetCents: nextBudgetCents,
      pricingTier: nextTier,
      platformFeeCents,
      cardProcessingFeeCents,
      totalCents,
      boostCount,
      autoBoostEnabled: false,
      lastBoostedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      budgetCents: nextBudgetCents,
      pricingTier: nextTier,
      totalCents,
      boostCount,
    });
  } catch (error) {
    console.error("Boost request error:", error);
    return NextResponse.json({ error: "Failed to boost request." }, { status: 500 });
  }
}
