import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import {
  normalizeVerificationStatus,
  type AttorneyVerificationStatus,
} from "@/lib/attorney-verification";
import { formatFullName } from "@/lib/utils";
import { SIGNUP_REVIEW_COLLECTION } from "@/lib/attorney-signup-review";

export async function GET(request: NextRequest) {
  const db = getAdminDb();
  try {
    const auth = await requirePlatformAdmin(
      request.headers.get("Authorization"),
      db
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const statusFilter = (request.nextUrl.searchParams.get("status") ||
      "pending") as AttorneyVerificationStatus | "all";

    const snap = await db.collection("attorneys_public").limit(500).get();
    const attorneys = [];

    for (const doc of snap.docs) {
      const data = doc.data();
      const verificationStatus = normalizeVerificationStatus(data);
      if (statusFilter !== "all" && verificationStatus !== statusFilter) {
        continue;
      }

      const [userSnap, reviewSnap] = await Promise.all([
        db.collection("users").doc(doc.id).get(),
        db.collection(SIGNUP_REVIEW_COLLECTION).doc(doc.id).get(),
      ]);
      const user = userSnap.data();
      const review = reviewSnap.data();

      const name =
        formatFullName(
          data.firstName as string | undefined,
          data.lastName as string | undefined
        ) ||
        formatFullName(
          user?.firstName as string | undefined,
          user?.lastName as string | undefined
        ) ||
        doc.id;

      attorneys.push({
        uid: doc.id,
        name,
        email: (user?.email as string) || "",
        barNumber: String(data.barNumber ?? ""),
        verificationStatus,
        barStatusAtCheck: data.barStatusAtCheck ?? data.barStatus ?? null,
        barRecordPdfPath: data.barRecordPdfPath ?? null,
        barRecordUrl: data.barRecordUrl ?? null,
        verifiedAt: data.verifiedAt?.toDate?.()?.toISOString?.() ?? null,
        rejectionReason: data.rejectionReason ?? null,
        firstName: data.firstName ?? "",
        lastName: data.lastName ?? "",
        signupReview: review
          ? {
              reasonCode: (review.reasonCode as string) ?? null,
              reason: (review.reason as string) ?? null,
              flaggedAt: review.flaggedAt?.toDate?.()?.toISOString?.() ?? null,
            }
          : null,
      });
    }

    // Invalid bar numbers first, then alphabetical.
    const priority = (a: { signupReview: { reasonCode: string | null } | null }) =>
      a.signupReview?.reasonCode === "invalid_bar_number" ? 0 : 1;
    attorneys.sort((a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name));

    // Onboarded attorneys whose public profile never got written are invisible
    // to the scan above; list them so the gap is visible to admins.
    const attorneyUsers = await db
      .collection("users")
      .where("role", "==", "attorney")
      .get();
    const onboarded = attorneyUsers.docs.filter(
      (doc) => doc.data().onboardingComplete === true
    );
    const publicSnaps = onboarded.length
      ? await db.getAll(
          ...onboarded.map((doc) => db.collection("attorneys_public").doc(doc.id))
        )
      : [];
    const missingPublicProfile = onboarded
      .filter((_, i) => !publicSnaps[i]?.exists)
      .map((doc) => {
        const user = doc.data();
        return {
          uid: doc.id,
          name:
            formatFullName(
              user.firstName as string | undefined,
              user.lastName as string | undefined
            ) || doc.id,
          email: (user.email as string) || "",
          barNumber: String(user.barNumber ?? ""),
          createdAt: user.createdAt?.toDate?.()?.toISOString?.() ?? null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({
      attorneys,
      count: attorneys.length,
      missingPublicProfile,
    });
  } catch (error) {
    console.error("Admin pending attorneys error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to list attorneys.",
      },
      { status: 500 }
    );
  }
}
