import { after, NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  handlePasswordResetRequest,
  sendFirebasePasswordResetEmail,
  type ResetAuth,
  type ResetDb,
} from "@/lib/password-reset";

const GENERIC_RESPONSE = {
  ok: true,
  message:
    "If an account exists for that email, we've sent password reset instructions.",
};

/**
 * Every response waits this long, whether or not the account exists, so
 * timing can't reveal account existence. Slower work finishes via after().
 */
const CONSTANT_RESPONSE_MS = 2500;

/** Forgot-password entry point. Always answers with the same body. */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || null;

  const work = (async () => {
    try {
      const auth = getAdminAuth();
      await handlePasswordResetRequest({
        db: getAdminDb() as unknown as ResetDb,
        auth: auth as unknown as ResetAuth,
        email: body.email,
        ip,
        sendResetEmail: (email) =>
          sendFirebasePasswordResetEmail(email, {
            generatePasswordResetLink: (address) => auth.generatePasswordResetLink(address),
          }),
      });
    } catch (error) {
      console.error("[password-reset] request failed", error);
    }
  })();

  after(() => work);
  await sleep(CONSTANT_RESPONSE_MS);

  return NextResponse.json(GENERIC_RESPONSE);
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
