import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { CONTACT_EMAIL } from "@/lib/constants";
import { isEmailConfigured, sendFeedbackSurveyEmail } from "@/lib/email";
import {
  FEEDBACK_COMMENT_MAX,
  feedbackRecommendLabel,
  feedbackRoleLabel,
  isFeedbackRating,
  isFeedbackRecommend,
  isFeedbackRole,
} from "@/lib/feedback-survey";
import { getAdminDb } from "@/lib/firebase/admin";
import { verifyRecaptchaToken } from "@/lib/recaptcha";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    if (!process.env.RECAPTCHA_SECRET_KEY) {
      return NextResponse.json(
        {
          error:
            "Feedback form is temporarily unavailable. Please email us directly.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const role = typeof body.role === "string" ? body.role.trim() : "";
    const overallRating = Number(body.overallRating);
    const easeOfUseRating = Number(body.easeOfUseRating);
    const recommend =
      typeof body.recommend === "string" ? body.recommend.trim() : "";
    const whatWentWell =
      typeof body.whatWentWell === "string"
        ? body.whatWentWell.trim().slice(0, FEEDBACK_COMMENT_MAX)
        : "";
    const whatToImprove =
      typeof body.whatToImprove === "string"
        ? body.whatToImprove.trim().slice(0, FEEDBACK_COMMENT_MAX)
        : "";
    const name =
      typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const email =
      typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
    const allowFollowUp = Boolean(body.allowFollowUp);
    const recaptchaToken =
      typeof body.recaptchaToken === "string" ? body.recaptchaToken : "";

    if (!isFeedbackRole(role)) {
      return NextResponse.json(
        { error: "Choose whether you are a hiring firm, appearance attorney, or other." },
        { status: 400 }
      );
    }

    if (!isFeedbackRating(overallRating) || !isFeedbackRating(easeOfUseRating)) {
      return NextResponse.json(
        { error: "Rate overall experience and ease of use from 1 to 5." },
        { status: 400 }
      );
    }

    if (!isFeedbackRecommend(recommend)) {
      return NextResponse.json(
        { error: "Tell us whether you would recommend Nevada Appearances." },
        { status: 400 }
      );
    }

    if (email && !EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "Enter a valid email address, or leave it blank." },
        { status: 400 }
      );
    }

    if (allowFollowUp && !email) {
      return NextResponse.json(
        { error: "Add an email if you want us to follow up." },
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
    const docRef = db.collection("feedback_surveys").doc();

    await docRef.set({
      role,
      overallRating,
      easeOfUseRating,
      recommend,
      ...(whatWentWell ? { whatWentWell } : {}),
      ...(whatToImprove ? { whatToImprove } : {}),
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
      allowFollowUp,
      remoteIp,
      userAgent,
      emailSent: false,
      createdAt: FieldValue.serverTimestamp(),
    });

    let emailSent = false;
    if (isEmailConfigured()) {
      const result = await sendFeedbackSurveyEmail({
        to: CONTACT_EMAIL,
        roleLabel: feedbackRoleLabel(role),
        overallRating,
        easeOfUseRating,
        recommendLabel: feedbackRecommendLabel(recommend),
        whatWentWell: whatWentWell || undefined,
        whatToImprove: whatToImprove || undefined,
        name: name || undefined,
        email: email || undefined,
        allowFollowUp,
        surveyId: docRef.id,
      });
      emailSent = result.sent;
      if (!result.sent) {
        console.error(
          "Feedback survey email failed:",
          result.error || result.skipped
        );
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

    return NextResponse.json({ ok: true, id: docRef.id, emailSent });
  } catch (err) {
    console.error("Feedback survey error:", err);
    return NextResponse.json(
      {
        error:
          "Unable to submit your feedback right now. Please email us directly.",
      },
      { status: 500 }
    );
  }
}
