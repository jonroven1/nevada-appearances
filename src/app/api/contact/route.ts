import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { CONTACT_EMAIL } from "@/lib/constants";
import { isEmailConfigured, sendContactFormEmail } from "@/lib/email";
import { getAdminDb } from "@/lib/firebase/admin";
import { verifyRecaptchaToken } from "@/lib/recaptcha";

const TOPICS = new Set([
  "General inquiry",
  "Hiring firm support",
  "Appearance attorney support",
  "Billing / payments",
  "Legal / formal notice",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    if (!process.env.RECAPTCHA_SECRET_KEY) {
      return NextResponse.json(
        { error: "Contact form is temporarily unavailable. Please email us directly." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
    const topic = typeof body.topic === "string" ? body.topic.trim() : "";
    const message =
      typeof body.message === "string" ? body.message.trim().slice(0, 5000) : "";
    const recaptchaToken =
      typeof body.recaptchaToken === "string" ? body.recaptchaToken : "";

    if (!name || !email || !topic || !message) {
      return NextResponse.json(
        { error: "Name, email, topic, and message are required." },
        { status: 400 }
      );
    }

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    if (!TOPICS.has(topic)) {
      return NextResponse.json({ error: "Choose a valid topic." }, { status: 400 });
    }

    if (message.length < 10) {
      return NextResponse.json(
        { error: "Message must be at least 10 characters." },
        { status: 400 }
      );
    }

    const forwarded = request.headers.get("x-forwarded-for");
    const remoteIp = forwarded?.split(",")[0]?.trim() || null;
    const captcha = await verifyRecaptchaToken(recaptchaToken, remoteIp);
    if (!captcha.ok) {
      return NextResponse.json(
        { error: "reCAPTCHA verification failed. Please try again." },
        { status: 400 }
      );
    }

    const userAgent = request.headers.get("user-agent")?.slice(0, 500) || null;
    const db = getAdminDb();
    const docRef = db.collection("contact_messages").doc();

    await docRef.set({
      name,
      email,
      topic,
      message,
      remoteIp,
      userAgent,
      emailSent: false,
      createdAt: FieldValue.serverTimestamp(),
    });

    let emailSent = false;
    if (isEmailConfigured()) {
      const result = await sendContactFormEmail({
        to: CONTACT_EMAIL,
        name,
        email,
        topic,
        message,
      });
      emailSent = result.sent;
      if (!result.sent) {
        console.error("Contact form email failed:", result.error || result.skipped);
        await docRef
          .update({
            emailSent: false,
            emailError: result.error || result.skipped || "send_failed",
          })
          .catch(() => undefined);
      } else {
        await docRef.update({ emailSent: true }).catch(() => undefined);
      }
    }

    // Message is persisted even when outbound email fails.
    return NextResponse.json({ ok: true, id: docRef.id, emailSent });
  } catch (err) {
    console.error("Contact form error:", err);
    return NextResponse.json(
      { error: "Unable to send your message right now. Please email us directly." },
      { status: 500 }
    );
  }
}
