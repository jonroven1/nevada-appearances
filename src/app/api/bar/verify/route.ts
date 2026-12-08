import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { isValidNevadaBarNumber, normalizeBarNumber } from "@/lib/matching";
import { flagAttorneyForManualReview } from "@/lib/attorney-signup-review";

/**
 * Called by onboarding right after an attorney finishes signup. Format-checks
 * the bar number, then queues the caller's own pending profile for manual
 * State Bar of Nevada review (and texts the owner). Nothing is auto-approved.
 * The caller cannot target another account.
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = await verifyIdToken(authHeader.slice(7));
    const body = (await request.json()) as { barNumber?: string };
    const barNumber = typeof body.barNumber === "string" ? body.barNumber : "";

    if (!isValidNevadaBarNumber(barNumber)) {
      return NextResponse.json({
        validFormat: false,
        normalized: normalizeBarNumber(barNumber),
        verified: false,
        message: "Enter a valid State Bar of Nevada number (digits only).",
      });
    }

    const normalized = normalizeBarNumber(barNumber);
    const db = getAdminDb();
    const userSnap = await db.collection("users").doc(decoded.uid).get();
    const isAttorney =
      userSnap.data()?.role === "attorney" &&
      userSnap.data()?.onboardingComplete === true;

    if (isAttorney) {
      await flagAttorneyForManualReview(db, decoded.uid);
    }

    return NextResponse.json({
      validFormat: true,
      normalized,
      verified: false,
      message:
        "Bar number format looks valid. We'll confirm your State Bar of Nevada record before you can accept jobs.",
    });
  } catch (error) {
    console.error("Bar verify error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Bar verification failed.",
      },
      { status: 500 }
    );
  }
}
