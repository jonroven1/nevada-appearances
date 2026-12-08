import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import { normalizeVerificationStatus } from "@/lib/attorney-verification";
import { formatFullName } from "@/lib/utils";

function toIso(value: unknown): string | null {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

/** Platform-admin detail for one attorney (user + public profile). */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uid: string }> }
) {
  const { uid } = await params;
  const db = getAdminDb();

  try {
    const auth = await requirePlatformAdmin(
      request.headers.get("Authorization"),
      db
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [userSnap, attorneySnap] = await Promise.all([
      db.collection("users").doc(uid).get(),
      db.collection("attorneys_public").doc(uid).get(),
    ]);

    if (!userSnap.exists && !attorneySnap.exists) {
      return NextResponse.json({ error: "Attorney not found." }, { status: 404 });
    }

    const user = userSnap.data() ?? {};
    const attorney = attorneySnap.data() ?? {};

    const name =
      formatFullName(
        (attorney.firstName as string | undefined) ??
          (user.firstName as string | undefined),
        (attorney.lastName as string | undefined) ??
          (user.lastName as string | undefined)
      ) ||
      (typeof user.email === "string" ? user.email : "") ||
      uid;

    return NextResponse.json({
      uid,
      name,
      email: (user.email as string) || "",
      role: user.role === "attorney" || user.role === "firm" ? user.role : null,
      firstName:
        (attorney.firstName as string) || (user.firstName as string) || "",
      lastName:
        (attorney.lastName as string) || (user.lastName as string) || "",
      phone: (user.phone as string) || "",
      barNumber: String(attorney.barNumber ?? user.barNumber ?? ""),
      website: (attorney.website as string) || (user.website as string) || "",
      counties: Array.isArray(attorney.counties) ? attorney.counties : [],
      remoteCounties: Array.isArray(attorney.remoteCounties)
        ? attorney.remoteCounties
        : [],
      practiceAreas: Array.isArray(attorney.practiceAreas)
        ? attorney.practiceAreas
        : [],
      courts: Array.isArray(attorney.courts) ? attorney.courts : [],
      appearanceFee:
        typeof attorney.appearanceFee === "number"
          ? attorney.appearanceFee
          : null,
      bio: (attorney.bio as string) || "",
      rating: typeof attorney.rating === "number" ? attorney.rating : 0,
      ratingCount:
        typeof attorney.ratingCount === "number" ? attorney.ratingCount : 0,
      completedAppearances:
        typeof attorney.completedAppearances === "number"
          ? attorney.completedAppearances
          : 0,
      verificationStatus: normalizeVerificationStatus(attorney),
      barStatusAtCheck:
        (attorney.barStatusAtCheck as string) ||
        (attorney.barStatus as string) ||
        null,
      barRecordPdfPath: (attorney.barRecordPdfPath as string) || null,
      barRecordUrl: (attorney.barRecordUrl as string) || null,
      verifiedAt: toIso(attorney.verifiedAt),
      rejectionReason: (attorney.rejectionReason as string) || null,
      onboardingComplete: user.onboardingComplete === true,
      isAdmin: user.isAdmin === true,
      hasPublicProfile: attorneySnap.exists,
      createdAt: toIso(user.createdAt),
    });
  } catch (error) {
    console.error("Admin attorney detail error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load attorney.",
      },
      { status: 500 }
    );
  }
}
