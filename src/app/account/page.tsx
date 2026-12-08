"use client";

import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AppSignOutCard } from "@/components/layout/AppSignOutCard";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { useAuth } from "@/contexts/AuthContext";
import { getProfileFullName } from "@/lib/utils";

function AccountHub() {
  const { profile } = useAuth();

  if (!profile) return null;

  if (profile.role !== "firm") {
    return (
      <Card>
        <h1 className="text-xl font-bold text-navy-900">Account</h1>
        <p className="mt-2 text-sm text-navy-600">
          Hiring account pages are for firms that post appearance requests.{" "}
          {profile.role === "attorney" ? (
            <>
              View{" "}
              <Link href="/earnings" className="font-medium underline">
                Earnings
              </Link>{" "}
              or your{" "}
              <Link href="/profile" className="font-medium underline">
                Profile
              </Link>
              .
            </>
          ) : (
            <>
              Go to your{" "}
              <Link href="/profile" className="font-medium underline">
                Profile
              </Link>
              .
            </>
          )}
        </p>
      </Card>
    );
  }

  const displayName =
    profile.firmName || getProfileFullName(profile) || profile.email;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-navy-900">Account</h1>
          <RoleBadge role="firm" />
        </div>
        <p className="mt-1 break-words text-navy-600">{displayName}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <Card className="flex flex-col">
          <h2 className="text-lg font-semibold text-navy-900">Request history</h2>
          <p className="mt-2 flex-1 text-sm text-navy-600">
            All appearance requests you&apos;ve submitted — open, matched, expired,
            and cancelled.
          </p>
          <Link href="/account/requests" className="mt-4">
            <Button className="w-full sm:w-auto">View request history</Button>
          </Link>
        </Card>

        <Card className="flex flex-col">
          <h2 className="text-lg font-semibold text-navy-900">Transaction history</h2>
          <p className="mt-2 flex-1 text-sm text-navy-600">
            Charges for matched appearances, including matched booking fee and attorney
            payout amounts.
          </p>
          <Link href="/account/transactions" className="mt-4">
            <Button className="w-full sm:w-auto">View transactions</Button>
          </Link>
        </Card>

        <Card className="flex flex-col">
          <h2 className="text-lg font-semibold text-navy-900">Payment method</h2>
          <p className="mt-2 flex-1 text-sm text-navy-600">
            {profile.hasPaymentMethod
              ? "A card is on file. You're only charged when an attorney accepts."
              : "Add a card before submitting appearance requests."}
          </p>
          <Link href="/profile" className="mt-4">
            <Button variant="outline" className="w-full sm:w-auto">
              {profile.hasPaymentMethod ? "Manage payment method" : "Add payment method"}
            </Button>
          </Link>
        </Card>

        <Card className="flex flex-col">
          <h2 className="text-lg font-semibold text-navy-900">Firm profile</h2>
          <p className="mt-2 flex-1 text-sm text-navy-600">
            Update firm name, contact info, address, and bar number.
          </p>
          <Link href="/profile" className="mt-4">
            <Button variant="outline" className="w-full sm:w-auto">
              Edit profile
            </Button>
          </Link>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold text-navy-900">Submit a new request</h2>
            <p className="mt-1 text-sm text-navy-600">
              Post an appearance and notify Nevada attorneys who cover that county.
            </p>
          </div>
          <Link href="/requests/new">
            <Button>New request</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default function AccountPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <AccountHub />
          <AppSignOutCard className="mt-6" />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
