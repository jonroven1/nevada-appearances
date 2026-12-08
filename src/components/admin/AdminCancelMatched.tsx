"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import type { CancelQuoteResponse } from "@/components/requests/CancelMatchedSheet";
import { useAuth } from "@/contexts/AuthContext";
import { formatCurrency, formatDate } from "@/lib/utils";

/** Admin: cancel a matched booking under the policy, or override to a full refund. */
export function AdminCancelMatched() {
  const { getIdToken } = useAuth();
  const [requestId, setRequestId] = useState("");
  const [fullRefund, setFullRefund] = useState(false);
  const [data, setData] = useState<CancelQuoteResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const authed = async (path: string, init: RequestInit = {}) => {
    const token = await getIdToken();
    if (!token) throw new Error("Not authenticated.");
    const res = await fetch(path, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? "Request failed.");
    return body;
  };

  const load = async (override = fullRefund) => {
    const id = requestId.trim();
    if (!id) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const body = await authed(
        `/api/requests/${encodeURIComponent(id)}/cancel${override ? "?fullRefund=true" : ""}`
      );
      if (!body.quote) {
        setData(null);
        setError(`This request is ${body.status}; only matched requests can be cancelled here.`);
        return;
      }
      setData(body as CancelQuoteResponse);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "Failed to load.");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!data) return;
    const q = data.quote;
    const ok = window.confirm(
      `Cancel ${requestId.trim()}? Refund ${formatCurrency(q.firmRefundCents)} to the firm${q.attorneyShareCents > 0 ? ` and pay the attorney ${formatCurrency(q.attorneyShareCents)}` : ""}. The attorney and firm are notified.`
    );
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      const body = await authed(`/api/requests/${encodeURIComponent(requestId.trim())}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullRefund, expectedTier: q.tier }),
      });
      setMessage(
        `Cancelled (${body.tier}). Refunded ${formatCurrency(body.refundAmountCents ?? 0)}; attorney share ${formatCurrency(body.attorneyShareCents ?? 0)} (${body.attorneyPayoutStatus}).`
      );
      setData(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel.");
    } finally {
      setBusy(false);
    }
  };

  const q = data?.quote;

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">Cancel a matched appearance</h2>
        <p className="mt-1 text-sm text-navy-600">
          Applies the Section 4.3 late-cancellation tiers by default. Check the override to
          refund the firm in full (the attorney then receives nothing).
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="admin-cancel-id">Request ID</Label>
          <Input
            id="admin-cancel-id"
            value={requestId}
            onChange={(e) => {
              setRequestId(e.target.value);
              setData(null);
            }}
            placeholder="appearance_requests document ID"
          />
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={busy || !requestId.trim()}>
          Load terms
        </Button>
      </div>
      <label className="flex items-center gap-2 text-sm text-navy-800">
        <input
          type="checkbox"
          checked={fullRefund}
          onChange={(e) => {
            setFullRefund(e.target.checked);
            if (data) void load(e.target.checked);
          }}
        />
        Override: full refund to the firm
      </label>

      {q && data && (
        <div className="rounded-lg border border-navy-100 p-3 text-sm text-navy-800">
          <p className="font-medium">{data.tierLabel}</p>
          <p className="mt-1">
            {data.caseLabel ?? "—"} · {data.appearanceType} · {formatDate(new Date(data.hearingMs))} ·{" "}
            {data.attorneyName ?? "attorney"}
          </p>
          <p className="mt-2">
            Refund to firm <strong>{formatCurrency(q.firmRefundCents)}</strong> of{" "}
            {formatCurrency(q.totalChargedCents)} · attorney share{" "}
            <strong>{formatCurrency(q.attorneyShareCents)}</strong> · kept{" "}
            {formatCurrency(q.retainedPlatformFeeCents + q.retainedCardProcessingCents)} ·{" "}
            {q.hoursBeforeHearing.toFixed(1)}h before start
          </p>
          <Button className="mt-3" onClick={() => void confirm()} disabled={busy}>
            {busy ? "Working…" : `Cancel & refund ${formatCurrency(q.firmRefundCents)}`}
          </Button>
        </div>
      )}
      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </Card>
  );
}
