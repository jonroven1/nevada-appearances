import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import {
  buildRoleChangedNotice,
  deliverAccountEmail,
} from "@/lib/account-notices";
import { roleLabel } from "@/lib/account-sync";

/** Grant or revoke platform admin on a user document. */
export async function POST(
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

    const body = (await request.json()) as { isAdmin?: boolean };
    const isAdmin = body.isAdmin !== false;

    const userRef = db.collection("users").doc(uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const user = snap.data() ?? {};
    const wasAdmin = user.isAdmin === true;

    await userRef.update({
      isAdmin,
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (wasAdmin !== isAdmin) {
      const base = roleLabel(String(user.role ?? ""));
      await deliverAccountEmail(
        typeof user.email === "string" ? user.email : null,
        buildRoleChangedNotice({
          firstName: typeof user.firstName === "string" ? user.firstName : "",
          fromRole: wasAdmin ? `${base} + platform admin` : base,
          toRole: isAdmin ? `${base} + platform admin` : base,
          occurredAt: new Date(),
        }),
        `role_changed uid=${uid}`
      );
    }

    return NextResponse.json({ success: true, uid, isAdmin });
  } catch (error) {
    console.error("Admin user update error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to update user.",
      },
      { status: 500 }
    );
  }
}
