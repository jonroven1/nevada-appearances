"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { useAuth } from "@/contexts/AuthContext";
import { isPlatformAdminProfile } from "@/lib/admin-client";
import type { AdminUserList } from "@/lib/admin-users";
import { formatDate } from "@/lib/utils";
import { AttorneyVerificationQueue } from "@/components/admin/AttorneyVerificationQueue";
import { CourtroomDirectoryCoverage } from "@/components/admin/CourtroomDirectoryCoverage";
import { PayoutReviewQueue } from "@/components/admin/PayoutReviewQueue";
import { AdminCancelMatched } from "@/components/admin/AdminCancelMatched";

function AdminContent() {
  const { profile, getIdToken } = useAuth();
  const [userUid, setUserUid] = useState("");
  const [requestId, setRequestId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState<AdminUserList | null>(null);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<"all" | "attorney" | "firm">("attorney");

  useEffect(() => {
    if (!isPlatformAdminProfile(profile)) return;

    let cancelled = false;

    void (async () => {
      try {
        const token = await getIdToken();
        const res = await fetch("/api/admin/users", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as AdminUserList & { error?: string };
        if (!res.ok) throw new Error(data.error || "Failed to load accounts.");
        if (!cancelled) setAccounts(data);
      } catch (err) {
        if (!cancelled) {
          setAccountsError(err instanceof Error ? err.message : "Failed to load accounts.");
        }
      } finally {
        if (!cancelled) setAccountsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [profile, getIdToken]);

  if (!isPlatformAdminProfile(profile)) {
    return (
      <Card>
        <h1 className="text-xl font-bold text-navy-900">Admin</h1>
        <p className="mt-2 text-sm text-navy-600">
          This page is for platform administrators only.
        </p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm underline">
          Back to dashboard
        </Link>
      </Card>
    );
  }

  const callAdmin = async (
    path: string,
    body?: Record<string, unknown>
  ): Promise<void> => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const token = await getIdToken();
      const res = await fetch(path, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed.");
      setMessage(JSON.stringify(data, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setLoading(false);
    }
  };

  const visibleUsers =
    accounts?.users.filter(
      (user) => roleFilter === "all" || user.role === roleFilter
    ) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-amber-700">
          Platform admin
        </p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900">Admin</h1>
        <p className="mt-2 text-sm text-navy-600">
          Accounts that have signed up, newest first. Every appearance
          attorney waits in the queue below until an admin confirms their
          State Bar of Nevada listing.
        </p>
      </div>

      <AttorneyVerificationQueue />

      <PayoutReviewQueue />

      <AdminCancelMatched />

      <CourtroomDirectoryCoverage />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold text-navy-900">Signups</h2>
            {accounts && (
              <p className="mt-1 text-sm text-navy-600">
                {accounts.counts.attorneysOnboarded} of {accounts.counts.attorneys}{" "}
                attorneys onboarded · {accounts.counts.firmsOnboarded} of{" "}
                {accounts.counts.firms} hiring accounts onboarded
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["attorney", "Attorneys"],
                ["firm", "Hiring"],
                ["all", "All"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRoleFilter(id)}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                  roleFilter === id
                    ? "border-navy-800 bg-navy-900 text-white"
                    : "border-navy-200 text-navy-700 hover:border-navy-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {accountsLoading && <p className="text-sm text-navy-500">Loading accounts…</p>}
        {accountsError && <p className="text-sm text-red-600">{accountsError}</p>}
        {accounts && !accountsLoading && visibleUsers.length === 0 && (
          <p className="text-sm text-navy-500">No accounts in this view.</p>
        )}
        {accounts && !accountsLoading && visibleUsers.length > 0 && (
          <ul className="divide-y divide-navy-100">
            {visibleUsers.map((user) => (
                <li key={user.uid} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {user.role === "attorney" ? (
                        <Link
                          href={`/admin/attorney-profile?uid=${encodeURIComponent(user.uid)}`}
                          className="font-medium text-navy-900 underline decoration-navy-300 underline-offset-2 hover:decoration-navy-700"
                        >
                          {user.name || user.email || user.uid}
                        </Link>
                      ) : (
                        <p className="font-medium text-navy-900">
                          {user.name || user.email || user.uid}
                        </p>
                      )}
                      {user.role && <RoleBadge role={user.role} />}
                      {user.isAdmin && (
                        <span className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-navy-600">{user.email || "No email"}</p>
                    <p className="mt-1 text-xs text-navy-500">
                      {user.onboardingComplete ? "Onboarding complete" : "Onboarding incomplete"}
                      {user.createdAt ? ` · ${formatDate(new Date(user.createdAt))}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setUserUid(user.uid);
                    }}
                  >
                    Use in tools
                  </Button>
                </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="font-semibold text-navy-900">Grant platform admin</h2>
        <div>
          <Label htmlFor="userUid">User UID</Label>
          <Input
            id="userUid"
            value={userUid}
            onChange={(e) => setUserUid(e.target.value)}
            placeholder="Firebase user id"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={loading || !userUid.trim()}
            onClick={() =>
              void callAdmin(`/api/admin/users/${userUid.trim()}`, {
                isAdmin: true,
              })
            }
          >
            Grant admin
          </Button>
          <Button
            variant="outline"
            disabled={loading || !userUid.trim()}
            onClick={() =>
              void callAdmin(`/api/admin/users/${userUid.trim()}`, {
                isAdmin: false,
              })
            }
          >
            Revoke admin
          </Button>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="font-semibold text-navy-900">Re-send job alerts</h2>
        <div>
          <Label htmlFor="requestId">Request ID</Label>
          <Input
            id="requestId"
            value={requestId}
            onChange={(e) => setRequestId(e.target.value)}
            placeholder="appearance_requests document id"
          />
        </div>
        <Button
          disabled={loading || !requestId.trim()}
          onClick={() =>
            void callAdmin(`/api/admin/requests/${requestId.trim()}/notify`)
          }
        >
          Send alerts (admin)
        </Button>
      </Card>

      {message && (
        <Card>
          <pre className="overflow-x-auto text-xs text-navy-800">{message}</pre>
        </Card>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

export default function AdminPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <AdminContent />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
