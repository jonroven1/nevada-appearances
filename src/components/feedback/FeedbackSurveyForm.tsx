"use client";

import { FormEvent, useEffect, useId, useRef, useState } from "react";
import Script from "next/script";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { CONTACT_EMAIL } from "@/lib/constants";
import {
  FEEDBACK_COMMENT_MAX,
  FEEDBACK_RATING_MAX,
  FEEDBACK_RATING_MIN,
  FEEDBACK_RECOMMEND,
  FEEDBACK_ROLES,
  type FeedbackRecommend,
  type FeedbackRole,
} from "@/lib/feedback-survey";

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";

type Grecaptcha = {
  ready: (cb: () => void) => void;
  render: (
    container: HTMLElement,
    parameters: {
      sitekey: string;
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => number;
  reset: (widgetId?: number) => void;
  getResponse: (widgetId?: number) => string;
};

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

const RATING_OPTIONS = Array.from(
  { length: FEEDBACK_RATING_MAX - FEEDBACK_RATING_MIN + 1 },
  (_, i) => FEEDBACK_RATING_MIN + i
);

function RatingSelect({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        name={id}
        required
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Select 1–5</option>
        {RATING_OPTIONS.map((rating) => (
          <option key={rating} value={String(rating)}>
            {rating} —{" "}
            {rating === 1
              ? "Poor"
              : rating === 2
                ? "Fair"
                : rating === 3
                  ? "Okay"
                  : rating === 4
                    ? "Good"
                    : "Excellent"}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function FeedbackSurveyForm() {
  const roleId = useId();
  const overallId = useId();
  const easeId = useId();
  const recommendId = useId();
  const wellId = useId();
  const improveId = useId();
  const nameId = useId();
  const emailId = useId();
  const followUpId = useId();
  const captchaHostRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number | null>(null);

  const [role, setRole] = useState<FeedbackRole | "">("");
  const [overallRating, setOverallRating] = useState("");
  const [easeOfUseRating, setEaseOfUseRating] = useState("");
  const [recommend, setRecommend] = useState<FeedbackRecommend | "">("");
  const [whatWentWell, setWhatWentWell] = useState("");
  const [whatToImprove, setWhatToImprove] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [allowFollowUp, setAllowFollowUp] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [captchaReady, setCaptchaReady] = useState(false);

  useEffect(() => {
    if (!SITE_KEY) return;

    let cancelled = false;
    let attempts = 0;

    const mountWidget = () => {
      const host = captchaHostRef.current;
      const grecaptcha = window.grecaptcha;
      if (cancelled || !host || !grecaptcha?.ready || !grecaptcha.render) {
        return false;
      }
      if (widgetIdRef.current !== null) return true;

      grecaptcha.ready(() => {
        if (cancelled || !captchaHostRef.current || widgetIdRef.current !== null) {
          return;
        }
        try {
          captchaHostRef.current.innerHTML = "";
          widgetIdRef.current = grecaptcha.render(captchaHostRef.current, {
            sitekey: SITE_KEY,
            callback: (token) => {
              setRecaptchaToken(token);
              setError(null);
            },
            "expired-callback": () => setRecaptchaToken(""),
            "error-callback": () => {
              setRecaptchaToken("");
              setError("reCAPTCHA failed to load. Please refresh and try again.");
            },
          });
          setCaptchaReady(true);
        } catch (err) {
          console.error("reCAPTCHA render failed:", err);
          setError("reCAPTCHA failed to load. Please refresh and try again.");
        }
      });
      return true;
    };

    if (mountWidget()) {
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setInterval(() => {
      attempts += 1;
      if (mountWidget() || attempts >= 50) {
        window.clearInterval(timer);
        if (attempts >= 50 && widgetIdRef.current === null) {
          setError(
            "Could not load reCAPTCHA. Check your network or ad blocker, then refresh."
          );
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const resetCaptcha = () => {
    setRecaptchaToken("");
    if (widgetIdRef.current !== null && window.grecaptcha) {
      window.grecaptcha.reset(widgetIdRef.current);
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!SITE_KEY) {
      setError(
        `Feedback form is not configured yet. Please email ${CONTACT_EMAIL} directly.`
      );
      return;
    }

    if (!role || !overallRating || !easeOfUseRating || !recommend) {
      setError("Please complete the required survey questions.");
      return;
    }

    if (allowFollowUp && !email.trim()) {
      setError("Add an email if you want us to follow up.");
      return;
    }

    const token =
      recaptchaToken ||
      (widgetIdRef.current !== null && window.grecaptcha
        ? window.grecaptcha.getResponse(widgetIdRef.current)
        : "");

    if (!token) {
      setError('Please complete the "I\'m not a robot" check.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          overallRating: Number(overallRating),
          easeOfUseRating: Number(easeOfUseRating),
          recommend,
          whatWentWell,
          whatToImprove,
          name,
          email,
          allowFollowUp,
          recaptchaToken: token,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error || "Unable to submit feedback. Please try again.");
        resetCaptcha();
        return;
      }

      setSent(true);
      setRole("");
      setOverallRating("");
      setEaseOfUseRating("");
      setRecommend("");
      setWhatWentWell("");
      setWhatToImprove("");
      setName("");
      setEmail("");
      setAllowFollowUp(false);
      resetCaptcha();
    } catch {
      setError("Unable to submit feedback. Please try again.");
      resetCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  if (!SITE_KEY) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-navy-800">
        The feedback form is not configured yet. Email{" "}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="font-medium underline underline-offset-2"
        >
          {CONTACT_EMAIL}
        </a>{" "}
        and we typically reply within one business day.
      </p>
    );
  }

  return (
    <>
      <Script
        src="https://www.google.com/recaptcha/api.js?render=explicit"
        strategy="afterInteractive"
        onError={() =>
          setError(
            "Could not load reCAPTCHA. Check your network or ad blocker, then refresh."
          )
        }
      />

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div>
          <Label htmlFor={roleId}>I am a…</Label>
          <Select
            id={roleId}
            name="role"
            required
            value={role}
            disabled={submitting}
            onChange={(e) => setRole(e.target.value as FeedbackRole | "")}
          >
            <option value="">Select one</option>
            {FEEDBACK_ROLES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <RatingSelect
          id={overallId}
          label="Overall experience"
          value={overallRating}
          disabled={submitting}
          onChange={setOverallRating}
        />

        <RatingSelect
          id={easeId}
          label="How easy was the platform to use?"
          value={easeOfUseRating}
          disabled={submitting}
          onChange={setEaseOfUseRating}
        />

        <div>
          <Label htmlFor={recommendId}>Would you recommend us?</Label>
          <Select
            id={recommendId}
            name="recommend"
            required
            value={recommend}
            disabled={submitting}
            onChange={(e) =>
              setRecommend(e.target.value as FeedbackRecommend | "")
            }
          >
            <option value="">Select one</option>
            {FEEDBACK_RECOMMEND.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor={wellId}>What went well? (optional)</Label>
          <Textarea
            id={wellId}
            name="whatWentWell"
            rows={4}
            maxLength={FEEDBACK_COMMENT_MAX}
            value={whatWentWell}
            disabled={submitting}
            onChange={(e) => setWhatWentWell(e.target.value)}
            placeholder="Matching, report flow, payouts, support — whatever helped."
          />
        </div>

        <div>
          <Label htmlFor={improveId}>What could be better? (optional)</Label>
          <Textarea
            id={improveId}
            name="whatToImprove"
            rows={4}
            maxLength={FEEDBACK_COMMENT_MAX}
            value={whatToImprove}
            disabled={submitting}
            onChange={(e) => setWhatToImprove(e.target.value)}
            placeholder="Anything confusing, missing, or slow."
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor={nameId}>Name (optional)</Label>
            <Input
              id={nameId}
              name="name"
              autoComplete="name"
              maxLength={120}
              value={name}
              disabled={submitting}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={emailId}>Email (optional)</Label>
            <Input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              disabled={submitting}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <label
          htmlFor={followUpId}
          className="flex items-start gap-3 text-sm text-navy-800"
        >
          <input
            id={followUpId}
            name="allowFollowUp"
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-navy-300 text-navy-800 focus:ring-navy-200"
            checked={allowFollowUp}
            disabled={submitting}
            onChange={(e) => setAllowFollowUp(e.target.checked)}
          />
          <span>
            It&apos;s okay to email me about this feedback (requires an email
            above).
          </span>
        </label>

        <div>
          <div ref={captchaHostRef} className="min-h-[78px]" />
          {!captchaReady && !error && (
            <p className="mt-1 text-xs text-navy-500">Loading reCAPTCHA…</p>
          )}
        </div>

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        {sent && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            Thanks — your feedback was submitted. We read every response.
          </p>
        )}

        <Button type="submit" disabled={submitting} size="lg">
          {submitting ? "Submitting…" : "Submit feedback"}
        </Button>
      </form>
    </>
  );
}
