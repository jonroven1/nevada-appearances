"use client";

import { FormEvent, useEffect, useId, useRef, useState } from "react";
import Script from "next/script";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { CONTACT_EMAIL } from "@/lib/constants";

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";

const TOPICS = [
  "General inquiry",
  "Hiring firm support",
  "Appearance attorney support",
  "Billing / payments",
  "Legal / formal notice",
] as const;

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

export function ContactForm() {
  const nameId = useId();
  const emailId = useId();
  const topicId = useId();
  const messageId = useId();
  const captchaHostRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [message, setMessage] = useState("");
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
        `Contact form is not configured yet. Please email ${CONTACT_EMAIL} directly.`
      );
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
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          topic,
          message,
          recaptchaToken: token,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error || "Unable to send your message. Please try again.");
        resetCaptcha();
        return;
      }

      setSent(true);
      setName("");
      setEmail("");
      setTopic(TOPICS[0]);
      setMessage("");
      resetCaptcha();
    } catch {
      setError("Unable to send your message. Please try again.");
      resetCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  if (!SITE_KEY) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-navy-800">
        The contact form is not configured yet. Email{" "}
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
          <Label htmlFor={nameId}>Name</Label>
          <Input
            id={nameId}
            name="name"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor={emailId}>Email</Label>
          <Input
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor={topicId}>Topic</Label>
          <Select
            id={topicId}
            name="topic"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          >
            {TOPICS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor={messageId}>Message</Label>
          <Textarea
            id={messageId}
            name="message"
            required
            rows={6}
            maxLength={5000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Include your account email and any request or matter ID when relevant."
          />
        </div>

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
            Thanks — your message was sent. We typically reply within one business
            day.
          </p>
        )}

        <Button type="submit" disabled={submitting} size="lg">
          {submitting ? "Sending…" : "Send message"}
        </Button>
      </form>
    </>
  );
}
