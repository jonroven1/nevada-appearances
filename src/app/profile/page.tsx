"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AppSignOutCard } from "@/components/layout/AppSignOutCard";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { PaymentMethodSetup } from "@/components/stripe/PaymentMethodSetup";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Card } from "@/components/ui/Card";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { CountyMultiSelect } from "@/components/attorneys/CountyMultiSelect";
import { SmsConsentCheckbox } from "@/components/sms/SmsConsentCheckbox";
import { useAuth } from "@/contexts/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import { pingAccountEvent } from "@/lib/account-events-client";
import { APP_NAME, PRACTICE_AREAS, ROLE_COPY } from "@/lib/constants";
import { SMS_CONSENT_VERSION } from "@/lib/sms-consent";
import {
  buildNewAttorneyPublicProfile,
  isValidAppearanceFeeCents,
} from "@/lib/attorney-public";
import {
  normalizeUsPhoneDigits,
  normalizeWebsiteUrl,
  phoneDigitsOnly,
  splitDisplayName,
} from "@/lib/utils";
import type { AttorneyPublicProfile, FirmPublicProfile } from "@/lib/types";
import { RatingSummary } from "@/components/reviews/StarRating";

function passwordChangeErrorMessage(err: unknown): string {
  if (!err || typeof err !== "object" || !("code" in err)) {
    return err instanceof Error ? err.message : "Failed to update password.";
  }
  const code = String(err.code);
  if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
    return "Current password is incorrect.";
  }
  if (code === "auth/weak-password") {
    return "New password must be at least 6 characters.";
  }
  if (code === "auth/requires-recent-login") {
    return "For security, sign out and sign back in, then try again.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many attempts. Wait a moment and try again.";
  }
  return err instanceof Error ? err.message : "Failed to update password.";
}

function ProfileForm() {
  const { user, profile, getIdToken, logout } = useAuth();
  const searchParams = useSearchParams();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [firmName, setFirmName] = useState("");
  const [phone, setPhone] = useState("");
  const [smsAlertsConsent, setSmsAlertsConsent] = useState(false);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("NV");
  const [zip, setZip] = useState("");
  const [barNumber, setBarNumber] = useState("");
  const [website, setWebsite] = useState("");
  const [counties, setCounties] = useState<string[]>([]);
  const [remoteCounties, setRemoteCounties] = useState<string[]>([]);
  const [practiceArea, setPracticeArea] = useState<string>(PRACTICE_AREAS[0]);
  const [appearanceFee, setAppearanceFee] = useState("175");
  const [bio, setBio] = useState("");
  const [courts, setCourts] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missingPublicProfile, setMissingPublicProfile] = useState(false);
  const [publicRating, setPublicRating] = useState<{
    rating: number;
    ratingCount: number;
  } | null>(null);

  const email = profile?.email || user?.email || "";
  const hasPasswordProvider =
    user?.providerData.some((p) => p.providerId === "password") ?? false;

  useEffect(() => {
    if (!profile) return;
    if (profile.firstName) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName ?? "");
    } else if (profile.displayName) {
      const names = splitDisplayName(profile.displayName);
      setFirstName(names.firstName);
      setLastName(names.lastName);
    }
    setFirmName(profile.firmName ?? "");
    setPhone(phoneDigitsOnly(profile.phone ?? "").slice(0, 10));
    setSmsAlertsConsent(profile.smsAlertsEnabled === true);
    setAddress(profile.address ?? "");
    setCity(profile.city ?? "");
    setState(profile.state ?? "NV");
    setZip(profile.zip ?? "");
    setBarNumber(profile.barNumber ?? "");
    setWebsite(profile.website ?? "");
  }, [profile]);

  useEffect(() => {
    if (!profile || profile.role !== "attorney") return;

    const loadAttorneyProfile = async () => {
      const db = getFirebaseDb();
      const snapshot = await getDoc(doc(db, "attorneys_public", profile.uid));
      if (!snapshot.exists()) {
        setMissingPublicProfile(true);
        return;
      }
      setMissingPublicProfile(false);

      const attorney = snapshot.data() as AttorneyPublicProfile;
      setBarNumber(attorney.barNumber);
      setWebsite(attorney.website ?? profile.website ?? "");
      setCounties(attorney.counties ?? []);
      setRemoteCounties(attorney.remoteCounties ?? []);
      setPracticeArea(attorney.practiceAreas[0] ?? PRACTICE_AREAS[0]);
      setCourts(attorney.courts.join(", "));
      setAppearanceFee(String(attorney.appearanceFee / 100));
      setBio(attorney.bio ?? "");
    };

    void loadAttorneyProfile();
  }, [profile]);

  useEffect(() => {
    if (!profile || profile.role !== "firm") return;

    const loadFirmProfile = async () => {
      const db = getFirebaseDb();
      const snapshot = await getDoc(doc(db, "firms_public", profile.uid));
      if (!snapshot.exists()) {
        setPublicRating({ rating: 0, ratingCount: 0 });
        return;
      }
      const firm = snapshot.data() as FirmPublicProfile;
      setPublicRating({
        rating: firm.rating ?? 0,
        ratingCount: firm.ratingCount ?? 0,
      });
    };

    void loadFirmProfile();
  }, [profile]);

  useEffect(() => {
    if (searchParams.get("payment") === "success") {
      setMessage("Payment method saved successfully.");
    }
  }, [searchParams]);

  const handlePaymentComplete = () => {
    setMessage("Payment method saved successfully.");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !email) return;

    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setChangingPassword(true);
    setPasswordError(null);
    setPasswordMessage(null);

    try {
      const credential = EmailAuthProvider.credential(email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      pingAccountEvent(() => user.getIdToken(true), "password_changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password updated.");
    } catch (err) {
      setPasswordError(passwordChangeErrorMessage(err));
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    if (profile.role === "attorney" && counties.length === 0) {
      setError("Select at least one county for in-person notifications.");
      return;
    }

    const feeCents = Math.round(parseFloat(appearanceFee) * 100);
    if (profile.role === "attorney" && !isValidAppearanceFeeCents(feeCents)) {
      setError("Default appearance fee must be between $50 and $5,000.");
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const db = getFirebaseDb();
      const normalizedWebsite = normalizeWebsiteUrl(website);
      const normalizedPhone = normalizeUsPhoneDigits(phone);
      if (normalizedPhone === null) {
        setError("Enter a 10-digit US phone number.");
        setSaving(false);
        return;
      }
      const previouslyOptedIn = profile.smsAlertsEnabled === true;
      const userUpdates: Record<string, unknown> = {
        firstName,
        lastName,
        barNumber,
        phone: normalizedPhone,
        address,
        city,
        state,
        zip,
        updatedAt: serverTimestamp(),
      };

      if (normalizedWebsite) {
        userUpdates.website = normalizedWebsite;
      }

      if (profile.role === "firm") {
        userUpdates.firmName = firmName;
      }

      if (profile.role === "attorney") {
        userUpdates.smsAlertsEnabled = smsAlertsConsent;
        if (smsAlertsConsent && !previouslyOptedIn) {
          userUpdates.smsConsentAt = serverTimestamp();
          userUpdates.smsConsentSource = "settings";
          userUpdates.smsConsentText = SMS_CONSENT_VERSION;
        } else if (!smsAlertsConsent && previouslyOptedIn) {
          userUpdates.smsOptOutAt = serverTimestamp();
        }
      }

      await updateDoc(doc(db, "users", profile.uid), userUpdates);

      if (
        profile.role === "attorney" &&
        smsAlertsConsent &&
        !previouslyOptedIn
      ) {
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

      if (profile.role === "firm") {
        const firmPublicUpdates: Record<string, unknown> = {
          firmName,
          firstName,
          lastName,
          updatedAt: serverTimestamp(),
        };
        if (normalizedWebsite) {
          firmPublicUpdates.website = normalizedWebsite;
        }
        if (city.trim()) {
          firmPublicUpdates.city = city.trim();
        }
        const firmPublicRef = doc(db, "firms_public", profile.uid);
        const firmPublicSnap = await getDoc(firmPublicRef);
        if (firmPublicSnap.exists()) {
          await updateDoc(firmPublicRef, firmPublicUpdates);
        } else {
          await setDoc(firmPublicRef, {
            uid: profile.uid,
            rating: 0,
            ratingCount: 0,
            completedAppearances: 0,
            ...firmPublicUpdates,
          });
        }
      }

      if (profile.role === "attorney") {
        const courtList = courts
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean);

        const attorneyRef = doc(db, "attorneys_public", profile.uid);
        const attorneySnap = await getDoc(attorneyRef);
        if (attorneySnap.exists()) {
          const attorneyUpdates: Record<string, unknown> = {
            firstName,
            lastName,
            barNumber,
            counties,
            remoteCounties,
            practiceAreas: [practiceArea],
            courts: courtList,
            appearanceFee: feeCents,
            updatedAt: serverTimestamp(),
          };

          if (normalizedWebsite) {
            attorneyUpdates.website = normalizedWebsite;
          }

          if (bio.trim()) {
            attorneyUpdates.bio = bio.trim();
          }

          await updateDoc(attorneyRef, attorneyUpdates);
        } else {
          // Signup finished without a public profile; create it pending review.
          await setDoc(
            attorneyRef,
            buildNewAttorneyPublicProfile({
              uid: profile.uid,
              firstName,
              lastName,
              barNumber,
              counties,
              remoteCounties,
              practiceAreas: [practiceArea],
              courts: courtList,
              appearanceFeeCents: feeCents,
              website: normalizedWebsite || undefined,
              bio,
              updatedAt: serverTimestamp(),
            })
          );
          setMissingPublicProfile(false);
          pingAccountEvent(getIdToken, "profile_updated");
          void (async () => {
            const token = await getIdToken();
            await fetch("/api/bar/verify", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ barNumber }),
            });
          })().catch(() => {
            // Admins still see the attorney in the review queue.
          });
          setMessage(
            "Profile updated. Your attorney profile was submitted for State Bar review."
          );
          return;
        }
      }

      pingAccountEvent(getIdToken, "profile_updated");
      setMessage("Profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-navy-900">Profile</h1>
          <RoleBadge role={profile.role} />
        </div>
        <p className="mt-1 text-navy-600">
          {profile.role === "attorney"
            ? "Update coverage, optional profile details, and contact info. Payouts connect when you accept a job (or from Earnings)."
            : ROLE_COPY[profile.role].onboardingSubtitle}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {profile.role === "firm" && publicRating && (
            <RatingSummary
              rating={publicRating.rating}
              ratingCount={publicRating.ratingCount}
            />
          )}
          <Link
            href={
              profile.role === "attorney"
                ? `/attorneys/${profile.uid}`
                : `/firms/${profile.uid}`
            }
            className="text-sm font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            View public profile
          </Link>
        </div>
      </div>

      {profile.role === "firm" && (
        <Card>
          <h2 className="text-lg font-semibold text-navy-900">Account</h2>
          <p className="mt-1 text-sm text-navy-600">
            View request history, transaction charges, and payment settings.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/account">
              <Button>Open account</Button>
            </Link>
            <Link href="/account/transactions">
              <Button variant="outline">Transactions</Button>
            </Link>
            <Link href="/account/requests">
              <Button variant="outline">Request history</Button>
            </Link>
          </div>
        </Card>
      )}

      {profile.role === "firm" && (
        <Card>
          <h2 className="text-lg font-semibold text-navy-900">Payment method</h2>
          <p className="mt-1 text-sm text-navy-600">
            Only pay if you get matched. Your card is saved securely and
            you&apos;re charged only when an attorney accepts.
          </p>
          <div className="mt-4">
            {profile.hasPaymentMethod ? (
              <p className="text-sm text-green-700">Payment method on file.</p>
            ) : (
              <PaymentMethodSetup
                onComplete={handlePaymentComplete}
                billingZip={profile.zip}
              />
            )}
          </div>
        </Card>
      )}

      {profile.role === "attorney" && (
        <Card>
          <h2 className="text-lg font-semibold text-navy-900">Payouts & earnings</h2>
          <p className="mt-1 text-sm text-navy-600">
            {profile.stripeConnectPayoutsEnabled
              ? profile.stripeConnectTaxReportingReady
                ? "Bank and tax ID are on file. Track jobs and open Stripe from Earnings."
                : "Bank connected — still add your SSN or EIN in Earnings for year-end 1099s."
              : "Connect your bank account and provide your SSN or EIN to get paid and receive a 1099."}
          </p>
          <div className="mt-4">
            <Link href="/earnings">
              <Button variant={profile.stripeConnectPayoutsEnabled ? "outline" : "primary"}>
                {profile.stripeConnectPayoutsEnabled
                  ? "View earnings"
                  : "Set up payouts"}
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {profile.role === "attorney" && missingPublicProfile && (
        <Card className="border-amber-300 bg-amber-50">
          <h2 className="text-lg font-semibold text-navy-900">
            Finish your attorney profile
          </h2>
          <p className="mt-1 text-sm text-navy-700">
            Your attorney profile didn&apos;t finish saving during signup, so it
            hasn&apos;t been sent for State Bar review yet. Choose your counties
            below and click Save profile to submit it.
          </p>
        </Card>
      )}

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              readOnly
              disabled
              className="bg-navy-50 text-navy-700"
            />
            <p className="mt-1 text-xs text-navy-500">
              Email is tied to your login and cannot be changed here.
            </p>
          </div>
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
            <Label htmlFor="barNumber">State Bar of Nevada number</Label>
            <Input
              id="barNumber"
              value={barNumber}
              onChange={(e) => setBarNumber(e.target.value)}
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
            <Label htmlFor="address">
              Address
              {profile.role === "attorney" ? " (optional)" : ""}
            </Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="123 Main St, Suite 100"
              required={profile.role === "firm"}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Label htmlFor="city">
                City{profile.role === "attorney" ? " (optional)" : ""}
              </Label>
              <Input
                id="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required={profile.role === "firm"}
              />
            </div>
            <div>
              <Label htmlFor="state">
                State{profile.role === "attorney" ? " (optional)" : ""}
              </Label>
              <Input
                id="state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                maxLength={2}
                required={profile.role === "firm"}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="zip">
              ZIP code{profile.role === "attorney" ? " (optional)" : ""}
            </Label>
            <Input
              id="zip"
              value={zip}
              onChange={(e) => setZip(e.target.value)}
              inputMode="numeric"
              required={profile.role === "firm"}
            />
          </div>
          <div>
            <Label htmlFor="phone">
              {profile.role === "attorney"
                ? "Mobile phone number"
                : "Telephone number"}
            </Label>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              placeholder="10 digits"
              value={phone}
              onChange={(e) =>
                setPhone(phoneDigitsOnly(e.target.value).slice(0, 10))
              }
              required
            />
          </div>
          {profile.role === "attorney" ? (
            <SmsConsentCheckbox
              checked={smsAlertsConsent}
              onChange={setSmsAlertsConsent}
            />
          ) : null}
          {profile.role === "firm" ? (
            <div>
              <Label htmlFor="firmName">Firm name</Label>
              <Input
                id="firmName"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                required
              />
            </div>
          ) : (
            <>
              <CountyMultiSelect
                label="Counties for in-person notifications"
                description="Select counties where you want notifications for in-person appearance jobs."
                selected={counties}
                onChange={setCounties}
              />
              <CountyMultiSelect
                label="Counties for remote notifications"
                description="Select counties where you want notifications for remote appearance jobs. Optional."
                selected={remoteCounties}
                onChange={setRemoteCounties}
              />
              <div>
                <Label htmlFor="practiceArea">Primary practice area</Label>
                <Select
                  value={practiceArea}
                  onChange={(e) => setPracticeArea(e.target.value)}
                >
                  {PRACTICE_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="courts">Courts (comma-separated)</Label>
                <Input
                  id="courts"
                  value={courts}
                  onChange={(e) => setCourts(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="appearanceFee">Default appearance fee ($)</Label>
                <Input
                  id="appearanceFee"
                  type="number"
                  min="50"
                  step="25"
                  value={appearanceFee}
                  onChange={(e) => setAppearanceFee(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                />
              </div>
            </>
          )}
          {message && <p className="text-sm text-green-700">{message}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="sticky bottom-0 -mx-4 border-t border-navy-100 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            <Button
              type="submit"
              disabled={saving || deleting}
              className="min-h-11 w-full sm:w-auto"
            >
              {saving ? "Saving..." : "Save profile"}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-navy-900">Password</h2>
        {hasPasswordProvider ? (
          <>
            <p className="mt-1 text-sm text-navy-600">
              Change the password you use to sign in with email.
            </p>
            <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
              <div>
                <Label htmlFor="currentPassword">Current password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="newPassword">New password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm new password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              {passwordMessage && (
                <p className="text-sm text-green-700">{passwordMessage}</p>
              )}
              {passwordError && (
                <p className="text-sm text-red-600">{passwordError}</p>
              )}
              <Button type="submit" disabled={changingPassword || deleting}>
                {changingPassword ? "Updating..." : "Update password"}
              </Button>
            </form>
          </>
        ) : (
          <p className="mt-1 text-sm text-navy-600">
            You signed in with Google. Manage your password in your{" "}
            <a
              href="https://myaccount.google.com/security"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-navy-800 underline-offset-2 hover:underline"
            >
              Google Account
            </a>
            .
          </p>
        )}
      </Card>

      <Card className="space-y-3 border-red-200">
        <h2 className="text-lg font-semibold text-navy-900">Delete account</h2>
        <p className="text-sm text-navy-600">
          Permanently delete your login, profile, and payout setup. You cannot
          delete while you have open or matched appearances — cancel or complete
          those first. This cannot be undone.
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={saving || deleting}
          onClick={async () => {
            const typed = window.prompt(
              `Type DELETE to permanently delete your ${APP_NAME} account.`
            );
            if (typed !== "DELETE") return;
            if (
              !window.confirm(
                "Delete your account now? You will be signed out immediately."
              )
            ) {
              return;
            }
            setDeleting(true);
            setError(null);
            try {
              const token = await getIdToken();
              if (!token) throw new Error("Not authenticated.");
              const res = await fetch("/api/account/delete", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ confirm: "DELETE" }),
              });
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error ?? "Failed to delete account.");
              }
              await logout();
              window.location.href = "/";
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Failed to delete account."
              );
              setDeleting(false);
            }
          }}
        >
          {deleting ? "Deleting…" : "Delete my account"}
        </Button>
      </Card>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-2xl px-4 py-10">
          <Suspense fallback={<Card>Loading...</Card>}>
            <ProfileForm />
          </Suspense>
          <AppSignOutCard className="mt-6" />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
