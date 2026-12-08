"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card } from "@/components/ui/Card";
import { CountyMultiSelect } from "@/components/attorneys/CountyMultiSelect";
import { SmsConsentCheckbox } from "@/components/sms/SmsConsentCheckbox";
import { ROLE_COPY } from "@/lib/constants";
import { useAuth } from "@/contexts/AuthContext";
import { captureAnalyticsEvent } from "@/lib/analytics";
import { pingAccountEvent } from "@/lib/account-events-client";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  isValidNevadaBarNumber,
  normalizeBarNumber,
} from "@/lib/matching";
import { SMS_CONSENT_VERSION } from "@/lib/sms-consent";
import { buildNewAttorneyPublicProfile } from "@/lib/attorney-public";
import {
  normalizeUsPhoneDigits,
  normalizeWebsiteUrl,
  phoneDigitsOnly,
  splitDisplayName,
} from "@/lib/utils";
import type { UserRole } from "@/lib/types";

function publicProfileErrorMessage(err: unknown): string {
  const detail = err instanceof Error ? err.message : String(err);
  return `We couldn't save your public profile, so signup isn't finished yet. Please try again — if it keeps failing, contact support. (${detail})`;
}

function OnboardingForm() {
  const { user, profile, getIdToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [role, setRole] = useState<UserRole>(
    searchParams.get("role") === "attorney" ? "attorney" : "firm"
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [firmName, setFirmName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("NV");
  const [zip, setZip] = useState("");
  const [barNumber, setBarNumber] = useState("");
  const [website, setWebsite] = useState("");
  const [counties, setCounties] = useState<string[]>([]);
  const [courts, setCourts] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [barAttestation, setBarAttestation] = useState(false);
  const [smsAlertsConsent, setSmsAlertsConsent] = useState(false);

  useEffect(() => {
    if (!profile?.onboardingComplete) return;
    router.replace("/dashboard");
  }, [profile, router]);

  useEffect(() => {
    if (!user?.displayName || firstName || lastName) return;
    const names = splitDisplayName(user.displayName);
    setFirstName(names.firstName);
    setLastName(names.lastName);
  }, [user, firstName, lastName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and Privacy Policy.");
      return;
    }

    if (role === "attorney" && counties.length === 0) {
      setError("Select at least one county you cover.");
      return;
    }

    if (role === "attorney") {
      if (!isValidNevadaBarNumber(barNumber)) {
        setError("Enter a valid State Bar of Nevada number (digits only).");
        return;
      }
      if (!barAttestation) {
        setError(
          "Confirm that you are an active member of the State Bar of Nevada."
        );
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const db = getFirebaseDb();
      const now = serverTimestamp();
      const normalizedWebsite =
        role === "firm" ? normalizeWebsiteUrl(website) : "";
      const normalizedBar =
        role === "attorney" ? normalizeBarNumber(barNumber) : barNumber.trim();

      const normalizedPhone = normalizeUsPhoneDigits(phone);
      if (normalizedPhone === null) {
        setError("Enter a 10-digit US phone number.");
        setLoading(false);
        return;
      }

      const userProfile: Record<string, unknown> = {
        uid: user.uid,
        email: user.email ?? "",
        role,
        firstName,
        lastName,
        phone: normalizedPhone,
        hasPaymentMethod: false,
        onboardingComplete: true,
        emailAlertsEnabled: role === "attorney" ? true : undefined,
        createdAt: now,
        updatedAt: now,
      };

      if (role === "firm") {
        userProfile.address = address;
        userProfile.city = city;
        userProfile.state = state;
        userProfile.zip = zip;
        userProfile.firmName = firmName;
        if (normalizedWebsite) {
          userProfile.website = normalizedWebsite;
        }
      }

      if (role === "attorney") {
        userProfile.smsAlertsEnabled = smsAlertsConsent;
        if (smsAlertsConsent) {
          userProfile.smsConsentAt = now;
          userProfile.smsConsentSource = "signup_web_form";
          userProfile.smsConsentText = SMS_CONSENT_VERSION;
        }
      }

      if (normalizedBar) {
        userProfile.barNumber = normalizedBar;
      }

      if (userProfile.emailAlertsEnabled === undefined) {
        delete userProfile.emailAlertsEnabled;
      }

      // Public profile first: users.onboardingComplete flips the AuthContext
      // snapshot and redirects away from this page, which would hide a failed
      // public-profile write and leave an account the admin queue never sees.
      try {
        if (role === "firm") {
          const firmPublic: Record<string, unknown> = {
            uid: user.uid,
            firmName,
            firstName,
            lastName,
            rating: 0,
            ratingCount: 0,
            completedAppearances: 0,
            updatedAt: now,
          };
          if (normalizedWebsite) {
            firmPublic.website = normalizedWebsite;
          }
          if (city.trim()) {
            firmPublic.city = city.trim();
          }
          await setDoc(doc(db, "firms_public", user.uid), firmPublic);
        }

        if (role === "attorney") {
          const courtList = courts
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean);
          const attorneyRef = doc(db, "attorneys_public", user.uid);
          const existing = await getDoc(attorneyRef);
          if (existing.exists()) {
            // Retry after a partial signup: only touch fields the form edits.
            await setDoc(
              attorneyRef,
              {
                firstName,
                lastName,
                barNumber: normalizedBar,
                counties,
                remoteCounties: counties,
                courts: courtList,
                updatedAt: now,
              },
              { merge: true }
            );
          } else {
            await setDoc(
              attorneyRef,
              buildNewAttorneyPublicProfile({
                uid: user.uid,
                firstName,
                lastName,
                barNumber: normalizedBar,
                counties,
                courts: courtList,
                updatedAt: now,
              })
            );
          }
        }
      } catch (err) {
        setError(publicProfileErrorMessage(err));
        return;
      }

      await setDoc(doc(db, "users", user.uid), userProfile, { merge: true });
      captureAnalyticsEvent("onboarding_complete", { role });
      pingAccountEvent(getIdToken, "welcome");

      if (role === "attorney" && smsAlertsConsent) {
        try {
          const token = await getIdToken();
          if (token) {
            void fetch("/api/sms/opt-in-confirm", {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        } catch {
          // Non-blocking confirmation SMS.
        }
      }

      try {
        const token = await getIdToken();
        if (token) {
          void fetch("/api/ops/event", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              type: "user_signup",
              subject: `New ${role} signup: ${firstName} ${lastName}`.trim(),
              details: {
                role,
                firstName,
                lastName,
                firmName: role === "firm" ? firmName : undefined,
                barNumber: role === "attorney" ? normalizedBar : undefined,
                counties:
                  role === "attorney" && counties.length
                    ? counties.join(", ")
                    : undefined,
                phone,
                city: role === "firm" ? city : undefined,
              },
            }),
          });
          if (role === "attorney") {
            void fetch("/api/bar/verify", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ barNumber: normalizedBar }),
            }).catch(() => {
              // Admins still see the attorney in the review queue.
            });
          }
        }
      } catch {
        // Non-blocking.
      }

      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <h1 className="text-2xl font-bold text-navy-900">
        {ROLE_COPY[role].onboardingTitle}
      </h1>
      <p className="mt-2 text-sm text-navy-600">
        {role === "attorney"
          ? "Name, phone, State Bar number, and counties — under 3 minutes. You keep 100% of the posted fee. Payouts connect when you accept your first job."
          : ROLE_COPY[role].onboardingSubtitle}
      </p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <Label>Account type</Label>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setRole("firm");
                router.replace("/onboarding?role=firm");
              }}
              className={`rounded-lg border p-3 text-left text-sm ${
                role === "firm"
                  ? "border-navy-700 bg-navy-50 ring-1 ring-navy-700"
                  : "border-navy-200 hover:border-navy-300"
              }`}
            >
              <span className="font-semibold text-navy-900">
                {ROLE_COPY.firm.shortLabel}
              </span>
              <p className="mt-1 text-navy-600">{ROLE_COPY.firm.tagline}</p>
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("attorney");
                router.replace("/onboarding?role=attorney");
              }}
              className={`rounded-lg border p-3 text-left text-sm ${
                role === "attorney"
                  ? "border-gold-600 bg-amber-50 ring-1 ring-gold-600"
                  : "border-navy-200 hover:border-navy-300"
              }`}
            >
              <span className="font-semibold text-navy-900">
                {ROLE_COPY.attorney.shortLabel}
              </span>
              <p className="mt-1 text-navy-600">{ROLE_COPY.attorney.tagline}</p>
            </button>
          </div>
        </div>

        {user?.email ? (
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={user.email} disabled readOnly />
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="firstName">First name</Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="lastName">Last name</Label>
            <Input
              id="lastName"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <Label htmlFor="phone">
            {role === "attorney" ? "Mobile phone number" : "Telephone number"}
          </Label>
          <Input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="10 digits"
            value={phone}
            onChange={(e) => setPhone(phoneDigitsOnly(e.target.value).slice(0, 10))}
            required
          />
        </div>

        {role === "attorney" ? (
          <SmsConsentCheckbox
            checked={smsAlertsConsent}
            onChange={setSmsAlertsConsent}
          />
        ) : null}

        {role === "attorney" ? (
          <>
            <div>
              <Label htmlFor="barNumber">State Bar of Nevada number</Label>
              <Input
                id="barNumber"
                value={barNumber}
                onChange={(e) => setBarNumber(e.target.value)}
                inputMode="numeric"
                placeholder="e.g. 12345"
                required
              />
              <p className="mt-1 text-xs text-navy-500">
                Our team checks this against the State Bar of Nevada directory
                (usually within one business day) before you can accept jobs.
                Payout setup happens when you accept your first appearance.
              </p>
            </div>

            <CountyMultiSelect
              label="Counties you cover"
              description="Get alerts for open appearances in these counties. You can refine remote vs in-person coverage later on Profile."
              selected={counties}
              onChange={setCounties}
            />

            <div>
              <Label htmlFor="courts">Courts you cover (optional)</Label>
              <Input
                id="courts"
                value={courts}
                onChange={(e) => setCourts(e.target.value)}
                placeholder="Regional Justice Center, Second Judicial District Court"
              />
              <p className="mt-1 text-xs text-navy-500">
                Comma-separated. Helps firms see where you already appear.
              </p>
            </div>

            <label className="flex items-start gap-2 text-sm text-navy-700">
              <input
                type="checkbox"
                className="mt-1"
                checked={barAttestation}
                onChange={(e) => setBarAttestation(e.target.checked)}
              />
              <span>
                I am an active member of the State Bar of Nevada and
                authorized to appear in the matters I accept.
              </span>
            </label>
          </>
        ) : (
          <>
            <div>
              <Label htmlFor="firmName">Firm name</Label>
              <Input
                id="firmName"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="website">Website (optional)</Label>
              <Input
                id="website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                onBlur={() => setWebsite(normalizeWebsiteUrl(website))}
                placeholder="http://yourfirm.com"
              />
            </div>
            <div>
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Main St, Suite 100"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="state">State</Label>
                <Input
                  id="state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  maxLength={2}
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="zip">ZIP code</Label>
              <Input
                id="zip"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                inputMode="numeric"
                required
              />
            </div>
          </>
        )}

        <label className="flex items-start gap-2 text-sm text-navy-700">
          <input
            type="checkbox"
            className="mt-1"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="underline" target="_blank">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline" target="_blank">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading
            ? "Saving..."
            : role === "firm"
              ? "Finish hiring account setup"
              : "Finish — under 3 minutes"}
        </Button>
        {role === "attorney" ? (
          <p className="text-center text-xs text-navy-500">
            Address, practice areas, bio, and Stripe payouts can wait until
            later. You&apos;ll connect payouts when you accept your first job.
          </p>
        ) : null}
      </form>
    </Card>
  );
}

export default function OnboardingPage() {
  return (
    <RequireAuth>
      <Header />
      <main className="mx-auto max-w-lg px-4 py-16">
        <Suspense fallback={<Card>Loading...</Card>}>
          <OnboardingForm />
        </Suspense>
      </main>
      <Footer />
    </RequireAuth>
  );
}
