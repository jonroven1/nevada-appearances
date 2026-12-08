"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { ROLE_COPY } from "@/lib/constants";
import {
  captureAnalyticsEvent,
  reregisterReferralSuperProperty,
} from "@/lib/analytics";
import { saveOnboardingRole, type OnboardingRole } from "@/lib/onboarding-role";
import { getStoredReferrer } from "@/lib/referral";
import { creditReferralAfterSignup } from "@/lib/referral-client";

/** `referred_by` on the event and, once, on the PostHog person. */
function referralProps(): Record<string, unknown> {
  const referredBy = getStoredReferrer();
  return referredBy
    ? { referred_by: referredBy, $set_once: { referred_by: referredBy } }
    : {};
}

function SignupForm() {
  const { signUpWithEmail, signInWithGoogle, logout, configured } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultRole: OnboardingRole =
    searchParams.get("role") === "attorney" ? "attorney" : "firm";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<OnboardingRole>(defaultRole);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const copy = ROLE_COPY[role];

  const selectRole = (next: OnboardingRole) => {
    setRole(next);
    router.replace(next === "attorney" ? "/signup?role=attorney" : "/signup?role=firm");
  };

  const goToOnboarding = () => {
    router.push(`/onboarding?role=${role}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      saveOnboardingRole(role);
      await signUpWithEmail(email, password);
      captureAnalyticsEvent("sign_up", { method: "email", role, ...referralProps() });
      void creditReferralAfterSignup();
      goToOnboarding();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      saveOnboardingRole(role);
      // Clear any stale session so Google account chooser can pick a different user.
      // logout() resets PostHog; re-register first-touch referral attribution after.
      await logout();
      reregisterReferralSuperProperty();
      const { isNewUser } = await signInWithGoogle();
      // Returning Google users must not count as sign_ups or referral credits.
      if (!isNewUser) return;
      captureAnalyticsEvent("sign_up", { method: "google", role, ...referralProps() });
      void creditReferralAfterSignup();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign up failed.");
    } finally {
      setLoading(false);
    }
  };

  if (!configured) {
    return (
      <Card>
        <p className="text-sm text-navy-600">
          Firebase is not configured. Copy <code>.env.local.example</code> to{" "}
          <code>.env.local</code> and add your Firebase credentials.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <p className="text-xs font-semibold uppercase tracking-wide text-navy-500">
        Choose your account type
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => selectRole("firm")}
          className={`rounded-lg border p-4 text-left ${
            role === "firm"
              ? "border-navy-700 bg-navy-50 ring-1 ring-navy-700"
              : "border-navy-200 hover:border-navy-300"
          }`}
        >
          <span className="font-semibold text-navy-900">{ROLE_COPY.firm.shortLabel}</span>
          <p className="mt-1 text-sm text-navy-600">{ROLE_COPY.firm.tagline}</p>
        </button>
        <button
          type="button"
          onClick={() => selectRole("attorney")}
          className={`rounded-lg border p-4 text-left ${
            role === "attorney"
              ? "border-gold-600 bg-amber-50 ring-1 ring-gold-600"
              : "border-navy-200 hover:border-navy-300"
          }`}
        >
          <span className="font-semibold text-navy-900">{ROLE_COPY.attorney.shortLabel}</span>
          <p className="mt-1 text-sm text-navy-600">{ROLE_COPY.attorney.tagline}</p>
        </button>
      </div>

      <h1 className="mt-8 text-2xl font-bold text-navy-900">{copy.signupTitle}</h1>
      <p className="mt-2 text-sm text-navy-600">{copy.signupSubtitle}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Creating account..." : `Create ${copy.shortLabel.toLowerCase()} account`}
        </Button>
      </form>
      <div className="my-4 text-center text-sm text-navy-500">or</div>
      <Button variant="outline" className="w-full" onClick={handleGoogle} disabled={loading}>
        Continue with Google as {copy.shortLabel.toLowerCase()}
      </Button>
      <p className="mt-6 text-center text-sm text-navy-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-navy-800 hover:underline">
          Sign in
        </Link>
      </p>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-16">
        <Suspense fallback={<Card>Loading...</Card>}>
          <SignupForm />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
