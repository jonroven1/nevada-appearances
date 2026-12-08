import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import twilio from "twilio";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  SMS_CONSENT_VERSION,
  SMS_HELP_KEYWORDS,
  SMS_HELP_REPLY_BODY,
  SMS_START_KEYWORDS,
  SMS_STOP_KEYWORDS,
  normalizeInboundKeyword,
} from "@/lib/sms-consent";
import {
  isSmsConfigured,
  sendOptInConfirmationSms,
  toE164Us,
} from "@/lib/sms";

function emptyTwiml() {
  return new NextResponse(
    '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
    {
      status: 200,
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    }
  );
}

function twimlMessage(body: string) {
  const escaped = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return new NextResponse(
    `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escaped}</Message></Response>`,
    {
      status: 200,
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    }
  );
}

function phoneLast4(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.slice(-4) || "????";
}

function national10(raw: string): string | null {
  const e164 = toE164Us(raw);
  if (!e164) return null;
  const digits = e164.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  if (digits.length === 10) return digits;
  return null;
}

async function findUserByPhone(phoneRaw: string) {
  const national = national10(phoneRaw);
  if (!national) return null;
  const db = getAdminDb();
  const snap = await db
    .collection("users")
    .where("phone", "==", national)
    .limit(5)
    .get();
  if (snap.empty) return null;
  // Prefer attorneys if multiple (unlikely).
  const attorney = snap.docs.find((d) => d.data().role === "attorney");
  return attorney ?? snap.docs[0];
}

/**
 * Twilio Messaging Service inbound webhook.
 * Configure: POST https://nevadaappearances.com/api/twilio/inbound
 */
export async function POST(request: NextRequest) {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) {
    console.error("Twilio inbound: TWILIO_AUTH_TOKEN missing");
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const signature = request.headers.get("x-twilio-signature") ?? "";
  const rawBody = await request.text();
  const params = Object.fromEntries(new URLSearchParams(rawBody));

  const publicBase =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "https://nevadaappearances.com";
  const webhookUrl = `${publicBase}/api/twilio/inbound`;

  const valid = twilio.validateRequest(authToken, signature, webhookUrl, params);
  if (!valid) {
    console.warn("Twilio inbound: invalid signature", {
      urlHost: publicBase,
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  const from = String(params.From ?? "");
  const body = String(params.Body ?? "");
  const keyword = normalizeInboundKeyword(body);

  console.info("Twilio inbound", {
    phoneLast4: phoneLast4(from),
    keyword: keyword.slice(0, 20),
  });

  try {
    if (
      (SMS_STOP_KEYWORDS as readonly string[]).includes(keyword)
    ) {
      const userDoc = await findUserByPhone(from);
      if (userDoc) {
        await userDoc.ref.update({
          smsAlertsEnabled: false,
          smsOptOutAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        console.info("SMS opt-out via keyword", {
          uid: userDoc.id,
          phoneLast4: phoneLast4(from),
        });
      }
      // Empty TwiML — Messaging Service / Advanced Opt-Out handles carrier reply.
      return emptyTwiml();
    }

    if ((SMS_START_KEYWORDS as readonly string[]).includes(keyword)) {
      const userDoc = await findUserByPhone(from);
      if (userDoc) {
        await userDoc.ref.update({
          smsAlertsEnabled: true,
          smsConsentAt: FieldValue.serverTimestamp(),
          smsConsentSource: "keyword_start",
          smsConsentText: SMS_CONSENT_VERSION,
          smsOptOutAt: FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        console.info("SMS opt-in via START", {
          uid: userDoc.id,
          phoneLast4: phoneLast4(from),
        });
        if (isSmsConfigured()) {
          const phone = String(userDoc.data().phone ?? from);
          const confirm = await sendOptInConfirmationSms({ to: phone });
          if (confirm.sent) {
            await userDoc.ref.update({
              smsOptInConfirmSentAt: FieldValue.serverTimestamp(),
            });
          }
        }
      }
      return emptyTwiml();
    }

    if ((SMS_HELP_KEYWORDS as readonly string[]).includes(keyword)) {
      return twimlMessage(SMS_HELP_REPLY_BODY);
    }
  } catch (error) {
    console.error("Twilio inbound handler error", {
      phoneLast4: phoneLast4(from),
      error: error instanceof Error ? error.message : "unknown",
    });
  }

  return emptyTwiml();
}
