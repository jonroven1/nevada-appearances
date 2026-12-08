import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import { deletePushToken, isValidPushToken, savePushToken } from "@/lib/push";

async function uidFrom(request: NextRequest): Promise<string | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  try {
    return (await verifyIdToken(authHeader.slice(7))).uid;
  } catch {
    return null;
  }
}

/** Register this device's FCM token for the signed-in user (iOS app). */
export async function POST(request: NextRequest) {
  const uid = await uidFrom(request);
  if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    token?: unknown;
    platform?: unknown;
  };
  if (!isValidPushToken(body.token)) {
    return NextResponse.json({ error: "Invalid token." }, { status: 400 });
  }
  const platform = body.platform === "android" ? "android" : "ios";

  try {
    await savePushToken(getAdminDb(), { uid, token: body.token, platform });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`[push-token] save failed uid=${uid}`, error);
    return NextResponse.json({ error: "Could not save token." }, { status: 500 });
  }
}

/** Unregister this device (sign-out). */
export async function DELETE(request: NextRequest) {
  const uid = await uidFrom(request);
  if (!uid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { token?: unknown };
  if (!isValidPushToken(body.token)) {
    return NextResponse.json({ error: "Invalid token." }, { status: 400 });
  }

  try {
    await deletePushToken(getAdminDb(), { uid, token: body.token });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`[push-token] delete failed uid=${uid}`, error);
    return NextResponse.json({ error: "Could not remove token." }, { status: 500 });
  }
}
