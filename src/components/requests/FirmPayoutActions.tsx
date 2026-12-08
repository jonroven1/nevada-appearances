"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import type { DisputeType } from "@/lib/payout-gating";

interface FirmPayoutActionsProps {
  canApprove: boolean;
  canFlag: boolean;
  reportSubmitted: boolean;
  onApprove: () => Promise<void>;
  onFlag: (type: DisputeType, reason: string) => Promise<void>;
}

/** Hiring firm: approve the report early, or flag a no-show / dispute before release. */
export function FirmPayoutActions({
  canApprove,
  canFlag,
  reportSubmitted,
  onApprove,
  onFlag,
}: FirmPayoutActionsProps) {
  const [showFlag, setShowFlag] = useState(false);
  const [type, setType] = useState<DisputeType>(reportSubmitted ? "dispute" : "no_show");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canApprove && !canFlag) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setShowFlag(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-navy-100 bg-white p-4">
      <p className="font-medium text-navy-900">
        {reportSubmitted ? "Review the appearance" : "Did the attorney appear?"}
      </p>
      <p className="text-sm text-navy-600">
        {reportSubmitted
          ? "You have 48 hours from the report to review. If everything looks right you can release the fee now; otherwise it releases automatically when the window ends. If the attorney didn't appear or something is wrong, flag it first — a flag freezes the payment until an admin reviews it and decides (release, full refund, or dismiss)."
          : "The attorney's fee stays held until they submit the appearance report. If they didn't appear, flag a no-show — the payment is frozen and an admin reviews it before anything is released or refunded."}
      </p>
      <div className="flex flex-wrap gap-2">
        {canApprove && (
          <Button
            onClick={() => {
              if (window.confirm("Release the attorney's fee now? This can't be undone.")) {
                void run(onApprove);
              }
            }}
            disabled={busy}
          >
            {busy && !showFlag ? "Releasing…" : "Approve & release payment"}
          </Button>
        )}
        {canFlag && !showFlag && (
          <Button variant="outline" onClick={() => setShowFlag(true)} disabled={busy}>
            Flag no-show or dispute
          </Button>
        )}
      </div>

      {canFlag && showFlag && (
        <form
          className="space-y-3 border-t border-navy-100 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => onFlag(type, reason));
          }}
        >
          <fieldset className="flex flex-wrap gap-4 text-sm text-navy-800">
            <legend className="mb-1 text-sm font-medium text-navy-800">Issue</legend>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="dispute-type"
                checked={type === "no_show"}
                onChange={() => setType("no_show")}
              />
              Attorney did not appear (no-show)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="dispute-type"
                checked={type === "dispute"}
                onChange={() => setType("dispute")}
              />
              Other dispute
            </label>
          </fieldset>
          <div>
            <Label htmlFor="dispute-reason">What happened?</Label>
            <Textarea
              id="dispute-reason"
              rows={3}
              maxLength={2000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Court clerk confirmed no appearance was made for our side."
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Submitting…" : "Submit for admin review"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowFlag(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
