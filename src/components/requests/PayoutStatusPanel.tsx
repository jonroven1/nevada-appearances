import { cn } from "@/lib/utils";
import {
  describePayoutStatus,
  type PayoutStatus,
  type PayoutViewerRole,
} from "@/lib/payout-gating";

const toneStyles = {
  info: "border-blue-100 bg-blue-50 text-blue-900",
  warn: "border-amber-100 bg-amber-50 text-amber-900",
  success: "border-green-100 bg-green-50 text-green-900",
  danger: "border-red-100 bg-red-50 text-red-900",
} as const;

const STEPS: Array<{ key: string; label: string }> = [
  { key: "accepted", label: "Accepted & paid" },
  { key: "report", label: "Report submitted" },
  { key: "released", label: "Payout released" },
];

function stepIndex(status: PayoutStatus | null): number {
  switch (status) {
    case "report_submitted":
    case "approved":
      return 1;
    case "released":
      return 2;
    default:
      return 0;
  }
}

export function PayoutStatusPanel({
  status,
  role,
  eligibleAtLabel,
  attorneyName,
  amountLabel,
}: {
  status: PayoutStatus | null;
  role: PayoutViewerRole;
  eligibleAtLabel?: string;
  attorneyName?: string;
  amountLabel?: string;
}) {
  const copy = describePayoutStatus(status, role, { eligibleAtLabel, attorneyName });
  if (!copy) return null;
  const current = stepIndex(status);
  const offTrack =
    status === "disputed" || status === "admin_review" || status === "refunded";

  return (
    <div
      className={cn("space-y-3 rounded-lg border p-4", toneStyles[copy.tone])}
      data-testid="payout-status"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{copy.title}</p>
        {amountLabel ? (
          <p className="text-sm font-medium opacity-80">
            {role === "attorney" ? "Your payout" : "Attorney fee"}: {amountLabel}
          </p>
        ) : null}
      </div>
      <p className="text-sm opacity-90">{copy.body}</p>
      <ol className="flex flex-wrap gap-2 text-xs">
        {STEPS.map((step, index) => {
          const done = !offTrack && index <= current;
          return (
            <li
              key={step.key}
              className={cn(
                "rounded-full px-2.5 py-1 font-medium",
                done ? "bg-white/80 text-navy-900" : "bg-white/40 text-navy-500"
              )}
            >
              {done ? "✓ " : ""}
              {step.label}
            </li>
          );
        })}
        {offTrack ? (
          <li className="rounded-full bg-white/80 px-2.5 py-1 font-medium text-red-800">
            {status === "refunded" ? "Refunded" : "Admin review"}
          </li>
        ) : null}
      </ol>
    </div>
  );
}
