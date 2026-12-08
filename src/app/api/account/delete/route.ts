import { NextRequest, NextResponse } from "next/server";
import {
  getAdminAuth,
  getAdminDb,
  getAdminStorage,
  verifyIdToken,
} from "@/lib/firebase/admin";
import { deleteUserAccount } from "@/lib/account-delete";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = await verifyIdToken(authHeader.slice(7));
    const body = (await request.json().catch(() => ({}))) as {
      confirm?: string;
      closeStripeConnect?: boolean;
    };

    if (body.confirm !== "DELETE") {
      return NextResponse.json(
        {
          error:
            'Confirmation required. Send { "confirm": "DELETE" } to permanently delete your account.',
        },
        { status: 400 }
      );
    }

    const result = await deleteUserAccount({
      db: getAdminDb(),
      auth: getAdminAuth(),
      storage: getAdminStorage(),
      uid: decoded.uid,
      closeStripeConnect: body.closeStripeConnect !== false,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Account delete error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to delete account.";
    const status = message.startsWith("Cannot delete account") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
