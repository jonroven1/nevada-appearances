"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import {
  FileAttachmentPicker,
  type PendingFile,
} from "@/components/requests/FileAttachmentPicker";
import { REPORT_OUTCOME_MIN, REPORT_TEXT_MAX } from "@/lib/payout-gating";

export interface AppearanceReportSubmission {
  appeared: boolean;
  outcome: string;
  nextHearingDate: string;
  noNextHearing: boolean;
  notes: string;
  files: PendingFile[];
}

interface AppearanceReportFormProps {
  payoutLabel: string;
  /** Booking is frozen (flagged or overdue) — an admin decides after the report. */
  underAdminReview?: boolean;
  onSubmit: (report: AppearanceReportSubmission) => Promise<void>;
}

export function AppearanceReportForm({
  payoutLabel,
  underAdminReview,
  onSubmit,
}: AppearanceReportFormProps) {
  const [appeared, setAppeared] = useState(false);
  const [outcome, setOutcome] = useState("");
  const [nextHearingDate, setNextHearingDate] = useState("");
  const [noNextHearing, setNoNextHearing] = useState(false);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!appeared) {
      setError("Confirm that you appeared before submitting.");
      return;
    }
    if (outcome.trim().length < REPORT_OUTCOME_MIN) {
      setError("Summarize the outcome or minute order (at least a sentence).");
      return;
    }
    if (!nextHearingDate && !noNextHearing) {
      setError("Enter the next hearing date, or check “No further hearing set.”");
      return;
    }
    if (!notes.trim()) {
      setError("Add notes for the hiring firm.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ appeared, outcome, nextHearingDate, noNextHearing, notes, files });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-navy-200 bg-white p-4"
      aria-labelledby="appearance-report-heading"
    >
      <div>
        <p id="appearance-report-heading" className="font-semibold text-navy-900">
          Appearance report
        </p>
        <p className="mt-1 text-sm text-navy-600">
          {underAdminReview
            ? `This booking is under admin review. Submit your report so an admin can review it before deciding on your ${payoutLabel} payout.`
            : `Submit after the appearance. Your ${payoutLabel} payout releases automatically 48 hours after you submit unless the firm flags a no-show or dispute.`}
        </p>
      </div>

      <label className="flex items-start gap-2 text-sm text-navy-800">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-navy-300"
          checked={appeared}
          onChange={(e) => setAppeared(e.target.checked)}
        />
        <span>
          I confirm I appeared (in person or remotely, as requested) for this
          appearance.
        </span>
      </label>

      <div>
        <Label htmlFor="report-outcome">Outcome / minute order summary</Label>
        <Textarea
          id="report-outcome"
          rows={4}
          maxLength={REPORT_TEXT_MAX}
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          placeholder="e.g. Status check held. Court set trial for 6/1/27 and ordered parties to mediate by 3/1/27. No sanctions."
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
        <div>
          <Label htmlFor="report-next-hearing">Next hearing date</Label>
          <Input
            id="report-next-hearing"
            type="date"
            value={nextHearingDate}
            disabled={noNextHearing}
            onChange={(e) => setNextHearingDate(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm text-navy-800">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-navy-300"
            checked={noNextHearing}
            onChange={(e) => {
              setNoNextHearing(e.target.checked);
              if (e.target.checked) setNextHearingDate("");
            }}
          />
          No further hearing set
        </label>
      </div>

      <div>
        <Label htmlFor="report-notes">Notes for the firm</Label>
        <Textarea
          id="report-notes"
          rows={3}
          maxLength={REPORT_TEXT_MAX}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Opposing counsel, judge's comments, follow-up tasks, anything the firm should know."
        />
      </div>

      <FileAttachmentPicker
        files={files}
        onChange={setFiles}
        disabled={submitting}
        hint="Minute order, tentative ruling, or check-in confirmation."
      />

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Button type="submit" disabled={submitting}>
        {submitting ? "Submitting…" : "Submit appearance report"}
      </Button>
    </form>
  );
}
