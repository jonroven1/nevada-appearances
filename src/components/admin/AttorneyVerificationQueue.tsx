"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { useAuth } from "@/contexts/AuthContext";
import { nvBarLookupUrl } from "@/lib/attorney-verification";

type PendingAttorney = {
  uid: string;
  name: string;
  email: string;
  barNumber: string;
  verificationStatus: string;
  barStatusAtCheck: string | null;
  barRecordPdfPath: string | null;
  firstName: string;
  lastName: string;
  signupReview: {
    reasonCode: string | null;
    reason: string | null;
    flaggedAt: string | null;
  } | null;
};

function SignupReviewNote({ review }: { review: PendingAttorney["signupReview"] }) {
  if (review?.reasonCode === "invalid_bar_number") {
    return (
      <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">
        <span className="font-semibold">Check bar number:</span> {review.reason}
      </p>
    );
  }
  return (
    <p className="mt-1 text-xs text-navy-500">
      Manual review: look up the bar number on the State Bar of Nevada directory.
    </p>
  );
}

type MissingPublicProfile = {
  uid: string;
  name: string;
  email: string;
  barNumber: string;
  createdAt: string | null;
};

export function AttorneyVerificationQueue() {
  const { getIdToken } = useAuth();
  const [attorneys, setAttorneys] = useState<PendingAttorney[]>([]);
  const [missingProfiles, setMissingProfiles] = useState<MissingPublicProfile[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<PendingAttorney | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [confirmedBarRecord, setConfirmedBarRecord] = useState(false);
  const [manualStatus, setManualStatus] = useState("Active");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/admin/attorneys/pending?status=pending", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load.");
      setAttorneys(data.attorneys ?? []);
      setMissingProfiles(data.missingPublicProfile ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load.");
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const authHeaders = async () => {
    const token = await getIdToken();
    return { Authorization: `Bearer ${token}` };
  };

  const uploadPdf = async (uid: string, file: File) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const token = await getIdToken();
      const form = new FormData();
      form.append("file", file);
      form.append("barStatusAtCheck", manualStatus);
      const res = await fetch(`/api/admin/attorneys/${uid}/bar-record`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      setMessage(`PDF uploaded: ${data.barRecordPdfPath}`);
      await load();
      setSelected((prev) =>
        prev && prev.uid === uid
          ? { ...prev, barRecordPdfPath: data.barRecordPdfPath, barStatusAtCheck: manualStatus }
          : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const openPdf = async (uid: string) => {
    try {
      const res = await fetch(`/api/admin/attorneys/${uid}/bar-record`, {
        headers: await authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No PDF.");
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open PDF.");
    }
  };

  const decide = async (uid: string, action: "approve" | "reject") => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/attorneys/${uid}/verify`, {
        method: "POST",
        headers: {
          ...(await authHeaders()),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          rejectionReason: action === "reject" ? rejectionReason : undefined,
          confirmedBarRecord,
          barStatusAtCheck: manualStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Decision failed.");
      setMessage(`${action} OK for ${uid}`);
      setSelected(null);
      setRejectionReason("");
      setConfirmedBarRecord(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  };

  const canApprove =
    Boolean(selected?.barRecordPdfPath) &&
    manualStatus.trim().toLowerCase() === "active" &&
    confirmedBarRecord;

  return (
    <Card id="attorney-verification" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-navy-900">
            Attorney verification queue
          </h2>
          <p className="mt-1 text-sm text-navy-600">
            Every new appearance attorney is reviewed by hand — the State Bar
            of Nevada has no reliable automated lookup. Open the directory,
            confirm the name, Active status, and discipline, save the result
            as a PDF, then approve.
          </p>
        </div>
        <Button variant="outline" disabled={loading || busy} onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {loading && <p className="text-sm text-navy-500">Loading…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && (
        <pre className="overflow-x-auto rounded bg-navy-50 p-2 text-xs text-navy-800">
          {message}
        </pre>
      )}

      {!loading && attorneys.length === 0 && (
        <p className="text-sm text-navy-500">No pending attorneys.</p>
      )}

      {!loading && missingProfiles.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-900">
            {missingProfiles.length} onboarded attorney
            {missingProfiles.length === 1 ? "" : "s"} missing a public profile
          </p>
          <p className="mt-1 text-xs text-amber-900">
            Signup finished but no attorney profile was saved, so they can&apos;t
            be reviewed yet. Ask them to open Profile, choose counties, and click
            Save profile — that submits them to this queue.
          </p>
          <ul className="mt-2 space-y-1 text-sm text-navy-800">
            {missingProfiles.map((m) => (
              <li key={m.uid}>
                <Link
                  href={`/admin/attorney-profile?uid=${encodeURIComponent(m.uid)}`}
                  className="font-medium underline decoration-navy-300 underline-offset-2 hover:decoration-navy-700"
                >
                  {m.name}
                </Link>{" "}
                · {m.email || "no email"}
                {m.barNumber ? ` · Bar #${m.barNumber}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="divide-y divide-navy-100">
        {attorneys.map((a) => (
          <li
            key={a.uid}
            className="flex flex-wrap items-start justify-between gap-3 py-3"
          >
            <div>
              <Link
                href={`/admin/attorney-profile?uid=${encodeURIComponent(a.uid)}`}
                className="font-medium text-navy-900 underline decoration-navy-300 underline-offset-2 hover:decoration-navy-700"
              >
                {a.name}
              </Link>
              <p className="text-sm text-navy-600">
                {a.email} · Bar #{a.barNumber}
              </p>
              <p className="text-xs text-navy-500">
                Status at check: {a.barStatusAtCheck || "—"} · PDF:{" "}
                {a.barRecordPdfPath ? "on file" : "missing"}
              </p>
              <SignupReviewNote review={a.signupReview} />
            </div>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setSelected(a);
                setConfirmedBarRecord(false);
                setManualStatus(a.barStatusAtCheck || "Active");
              }}
            >
              Review
            </Button>
          </li>
        ))}
      </ul>

      {selected && (
        <div className="space-y-4 rounded-lg border border-navy-200 p-4">
          <h3 className="font-semibold text-navy-900">
            Review: {selected.name}
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded bg-navy-50 p-3 text-sm">
              <p className="font-medium text-navy-900">Submitted</p>
              <p>
                {selected.firstName} {selected.lastName}
              </p>
              <p>Bar #{selected.barNumber}</p>
            </div>
            <div className="rounded bg-navy-50 p-3 text-sm">
              <p className="font-medium text-navy-900">State Bar of Nevada</p>
              <ol className="mt-1 list-decimal space-y-1 pl-4 text-navy-700">
                <li>Open the directory and find Bar #{selected.barNumber}.</li>
                <li>Check the name, &ldquo;ATTORNEY Active&rdquo; status, and Disciplinary Actions.</li>
                <li>Print the result to PDF and upload it below.</li>
              </ol>
              <a
                href={nvBarLookupUrl(selected.barNumber)}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block underline"
              >
                Open State Bar of Nevada directory
              </a>
            </div>
          </div>

          {selected.barRecordPdfPath && (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy}
                variant="outline"
                onClick={() => void openPdf(selected.uid)}
              >
                View PDF
              </Button>
            </div>
          )}

          <div>
            <Label htmlFor="manualStatus">Bar status at check</Label>
            <Input
              id="manualStatus"
              value={manualStatus}
              onChange={(e) => setManualStatus(e.target.value)}
              placeholder="Active"
            />
          </div>

          <div>
            <Label htmlFor="manualPdf">State Bar record PDF</Label>
            <Input
              id="manualPdf"
              type="file"
              accept="application/pdf"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadPdf(selected.uid, file);
              }}
            />
          </div>

          <label className="flex items-start gap-2 text-sm text-navy-800">
            <input
              type="checkbox"
              className="mt-1"
              checked={confirmedBarRecord}
              onChange={(e) => setConfirmedBarRecord(e.target.checked)}
            />
            <span>
              I looked up Bar #{selected.barNumber} on the State Bar of Nevada
              directory: the name matches {selected.name}, the status is Active,
              and there is no discipline that should block approval.
            </span>
          </label>

          <div>
            <Label htmlFor="rejectReason">Rejection reason</Label>
            <Input
              id="rejectReason"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Required to reject"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy || !canApprove}
              onClick={() => void decide(selected.uid, "approve")}
            >
              Approve
            </Button>
            <Button
              variant="outline"
              disabled={busy || !rejectionReason.trim()}
              onClick={() => void decide(selected.uid, "reject")}
            >
              Reject
            </Button>
          </div>
          {!canApprove && (
            <p className="text-xs text-navy-500">
              Approve stays disabled until a PDF is on file, status is Active,
              and you confirm the State Bar of Nevada listing.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
