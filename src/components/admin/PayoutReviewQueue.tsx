"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Textarea";
import { AppearanceReportView } from "@/components/requests/AppearanceReportView";
import { PayoutStatusPanel } from "@/components/requests/PayoutStatusPanel";
import { useAuth } from "@/contexts/AuthContext";
import {
  DISPUTE_TYPE_LABELS,
  type DisputeType,
  type PayoutStatus,
} from "@/lib/payout-gating";
import type { RequestAttachment } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";

export interface AdminPayoutRow {
  id: string;
  status: string;
  payoutStatus: PayoutStatus | null;
  firmName: string;
  attorneyName: string;
  caseNumber: string;
  caseName: string;
  county: string;
  court: string;
  hearingType: string;
  hearingDate: string | null;
  budgetCents: number;
  totalCents: number;
  payoutEligibleAt: string | null;
  report: {
    appeared: boolean;
    outcome: string;
    nextHearingDate: string | null;
    notes: string;
    attachments: RequestAttachment[];
    submittedAt: string | null;
  } | null;
  adminReview: { reason: string; escalatedAt: string | null } | null;
  reportReminder24hSentAt: string | null;
  reportReminder72hSentAt: string | null;
  dispute: {
    type: DisputeType;
    reason: string;
    flaggedByRole: string;
    flaggedAt: string | null;
    resolution: string | null;
  } | null;
}

const fmt = (iso: string | null) => (iso ? formatDate(new Date(iso)) : "—");

function PayoutRow({
  row,
  onAction,
}: {
  row: AdminPayoutRow;
  onAction: (id: string, action: string, note: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const act = async (action: string, confirmText: string) => {
    if (!window.confirm(confirmText)) return;
    setBusy(true);
    setError(null);
    try {
      await onAction(row.id, action, note);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const frozen = row.payoutStatus === "disputed" || row.payoutStatus === "admin_review";
  const caseLabel = [row.caseNumber, row.caseName].filter(Boolean).join(" — ") || row.id;

  return (
    <li className="space-y-3 rounded-lg border border-navy-100 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-navy-900">{caseLabel}</p>
          <p className="text-sm text-navy-600">
            {row.firmName} → {row.attorneyName || "—"} · {row.county} — {row.court}
          </p>
          <p className="text-xs text-navy-500">
            {row.hearingType} · {fmt(row.hearingDate)} · fee {formatCurrency(row.budgetCents)}{" "}
            (charged {formatCurrency(row.totalCents)}) · request {row.id}
          </p>
        </div>
      </div>

      <PayoutStatusPanel
        status={row.payoutStatus}
        role="admin"
        eligibleAtLabel={row.payoutEligibleAt ? fmt(row.payoutEligibleAt) : undefined}
        attorneyName={row.attorneyName}
      />

      {row.dispute && (
        <div className="rounded-lg border border-red-100 bg-white p-3 text-sm">
          <p className="font-medium text-red-800">
            {DISPUTE_TYPE_LABELS[row.dispute.type] ?? row.dispute.type} flagged by{" "}
            {row.dispute.flaggedByRole} · {fmt(row.dispute.flaggedAt)}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-navy-800">{row.dispute.reason}</p>
        </div>
      )}

      {row.adminReview && row.payoutStatus === "admin_review" && (
        <div className="rounded-lg border border-red-100 bg-white p-3 text-sm">
          <p className="font-medium text-red-800">
            No appearance report 72h after the hearing · escalated {fmt(row.adminReview.escalatedAt)}
          </p>
          <p className="mt-1 text-navy-700">
            Reminders sent: 24h {row.reportReminder24hSentAt ? fmt(row.reportReminder24hSentAt) : "—"} ·
            72h {row.reportReminder72hSentAt ? fmt(row.reportReminder72hSentAt) : "—"}
          </p>
        </div>
      )}

      {row.report ? (
        <AppearanceReportView
          attorneyName={row.attorneyName}
          report={{
            ...row.report,
            submittedAt: row.report.submittedAt ? new Date(row.report.submittedAt) : null,
          }}
        />
      ) : (
        <p className="text-sm text-amber-800">No appearance report submitted yet.</p>
      )}

      <div className="space-y-2">
        <Textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Resolution note (optional, stored on the request)"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={busy || !row.report}
            title={row.report ? undefined : "Requires a submitted appearance report"}
            onClick={() =>
              void act("release", "Transfer the attorney fee now? This can't be undone.")
            }
          >
            Release payout
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              void act(
                "refund",
                "Refund the firm's full charge (appearance fee + booking fee + card processing) and cancel this appearance? The attorney will not be paid."
              )
            }
          >
            Full refund to firm
          </Button>
          {frozen && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() =>
                void act(
                  "dismiss",
                  "Dismiss and return to the normal schedule? If the 48h review window already ended, the payout releases on the next hourly run."
                )
              }
            >
              Dismiss
            </Button>
          )}
          {!frozen && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void act("flag", "Put this payout on hold for admin review?")}
            >
              Hold for review
            </Button>
          )}
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </li>
  );
}

/** Admin: payouts awaiting report, in firm review, or disputed. */
export function PayoutReviewQueue() {
  const { getIdToken } = useAuth();
  const [rows, setRows] = useState<AdminPayoutRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const token = await getIdToken();
        const res = await fetch("/api/admin/payouts", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load payouts.");
        if (!cancelled) {
          setRows(data.rows as AdminPayoutRow[]);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load payouts.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getIdToken, reloadKey]);

  const onAction = async (id: string, action: string, note: string) => {
    const token = await getIdToken();
    const path =
      action === "flag" ? `/api/requests/${id}/dispute` : `/api/admin/requests/${id}/payout`;
    const body =
      action === "flag"
        ? { type: "dispute", reason: note.trim() || "Held by admin for review." }
        : { action, note };
    const res = await fetch(path, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Action failed.");
    setReloadKey((key) => key + 1);
  };

  const disputedCount =
    rows?.filter((r) => r.payoutStatus === "disputed" || r.payoutStatus === "admin_review")
      .length ?? 0;

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="font-semibold text-navy-900">Appearance reports & payouts</h2>
        <p className="mt-1 text-sm text-navy-600">
          Attorney fees are held on the platform until the appearance report is in.
          Flagged and overdue bookings are frozen until you release, refund in full, or dismiss.
          {disputedCount > 0 ? ` ${disputedCount} need a decision.` : ""}
        </p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {rows === null && !error && <p className="text-sm text-navy-600">Loading…</p>}
      {rows && rows.length === 0 && (
        <p className="text-sm text-navy-600">Nothing awaiting review.</p>
      )}
      {rows && rows.length > 0 && (
        <ul className="space-y-4">
          {rows.map((row) => (
            <PayoutRow key={row.id} row={row} onAction={onAction} />
          ))}
        </ul>
      )}
    </Card>
  );
}
