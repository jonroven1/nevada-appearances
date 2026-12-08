"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import type { CancellationQuote } from "@/lib/cancellation-policy";
import { formatCurrency, formatDate } from "@/lib/utils";

export type CancelQuoteResponse = {
  quote: CancellationQuote;
  tierLabel: string;
  deadlines: {
    graceEndsAtMs: number | null;
    fullRefundEndsAtMs: number;
    lateShareStartsAtMs: number;
    veryLateStartsAtMs: number;
  };
  hearingMs: number;
  appearanceType: "hearing" | "deposition" | string;
  attorneyName: string | null;
  caseLabel: string | null;
};

type Props = {
  open: boolean;
  loading: boolean;
  confirming: boolean;
  data: CancelQuoteResponse | null;
  error: string | null;
  /** Shown when the tier moved between the quote and the confirm click. */
  notice: string | null;
  onConfirm: () => void;
  onClose: () => void;
};

function Row({
  label,
  value,
  strong,
  muted,
}: {
  label: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className={muted ? "text-navy-500" : "text-navy-700"}>{label}</dt>
      <dd
        className={
          strong
            ? "whitespace-nowrap font-semibold text-navy-900 tabular-nums"
            : muted
              ? "whitespace-nowrap text-navy-500 tabular-nums"
              : "whitespace-nowrap text-navy-800 tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  );
}

export function CancelMatchedSheet({
  open,
  loading,
  confirming,
  data,
  error,
  notice,
  onConfirm,
  onClose,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !confirming) onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, confirming, onClose]);

  if (!open) return null;

  const quote = data?.quote;
  const attorney = data?.attorneyName || "The appearance attorney";
  const eventNoun = data?.appearanceType === "deposition" ? "deposition" : "hearing";
  const late = Boolean(quote && quote.attorneyShareCents > 0);
  const keptFees = quote
    ? quote.retainedPlatformFeeCents + quote.retainedCardProcessingCents
    : 0;
  const d = data?.deadlines;
  const now = quote?.cancelledAtMs ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={() => !confirming && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-sheet-title"
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:max-w-md sm:rounded-2xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-navy-200 sm:hidden" />
        <h2 id="cancel-sheet-title" className="text-lg font-semibold text-navy-900">
          Cancel this matched {data?.appearanceType === "deposition" ? "deposition" : "appearance"}?
        </h2>
        {data?.caseLabel && <p className="mt-0.5 text-sm text-navy-500">{data.caseLabel}</p>}

        {loading && !quote && (
          <p className="mt-4 text-sm text-navy-600">Calculating your refund…</p>
        )}

        {quote && (
          <>
            <span
              className={
                late
                  ? "mt-4 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900"
                  : "mt-4 inline-block rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800"
              }
            >
              {data!.tierLabel}
            </span>

            <p className="mt-3 text-base leading-snug text-navy-900" data-testid="cancel-summary">
              {late ? (
                <>
                  Cancelling now: you&apos;ll be refunded{" "}
                  <strong>{formatCurrency(quote.firmRefundCents)}</strong>; the attorney receives{" "}
                  <strong>{formatCurrency(quote.attorneyShareCents)}</strong> for the late
                  cancellation.
                </>
              ) : (
                <>
                  Cancelling now: you&apos;ll be refunded{" "}
                  <strong>{formatCurrency(quote.firmRefundCents)}</strong>, the full charge.{" "}
                  {attorney} receives nothing.
                </>
              )}
            </p>

            <dl className="mt-4 divide-y divide-navy-100 rounded-lg border border-navy-100 px-3 text-sm">
              <Row label="You were charged" value={formatCurrency(quote.totalChargedCents)} />
              <Row
                label="Refund to your card"
                value={formatCurrency(quote.firmRefundCents)}
                strong
              />
              {late && (
                <>
                  <Row
                    label={`Attorney's late-cancellation payment (${quote.attorneySharePercent}% of ${formatCurrency(quote.appearanceFeeCents)})`}
                    value={formatCurrency(quote.attorneyShareCents)}
                  />
                  <Row
                    label="Booking fee + card processing on kept amounts (not refunded)"
                    value={formatCurrency(keptFees)}
                    muted
                  />
                </>
              )}
            </dl>

            {d && (
              <ul className="mt-4 space-y-1 text-xs text-navy-600">
                {d.graceEndsAtMs && now < d.graceEndsAtMs && (
                  <li>
                    Full refund (2-hour window after acceptance) until{" "}
                    {formatDate(new Date(d.graceEndsAtMs))}.
                  </li>
                )}
                <li className={quote.tier === "full" ? "font-semibold text-navy-800" : undefined}>
                  Full refund until {formatDate(new Date(d.fullRefundEndsAtMs))} (48 hours before
                  the {eventNoun}).
                </li>
                <li className={quote.tier === "late_25" ? "font-semibold text-navy-800" : undefined}>
                  Attorney receives 25% of the fee from then until{" "}
                  {formatDate(new Date(d.veryLateStartsAtMs))}.
                </li>
                <li className={quote.tier === "late_50" ? "font-semibold text-navy-800" : undefined}>
                  Attorney receives 50% from then until the {eventNoun} starts (
                  {formatDate(new Date(data!.hearingMs))}).
                </li>
              </ul>
            )}

            <p className="mt-3 text-xs text-navy-500">
              The time we receive your cancellation counts. If the terms change before you
              confirm, we&apos;ll show you the new amounts first. See{" "}
              <Link href="/terms#section-4-3" className="underline" target="_blank">
                Terms Section 4.3
              </Link>
              .
            </p>
          </>
        )}

        {notice && (
          <p className="mt-3 rounded-md bg-amber-50 p-2 text-sm text-amber-900">{notice}</p>
        )}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button autoFocus variant="outline" onClick={onClose} disabled={confirming}>
            Keep booking
          </Button>
          <Button
            onClick={onConfirm}
            disabled={!quote || confirming || loading}
            className="bg-red-700 hover:bg-red-800"
          >
            {confirming
              ? "Cancelling…"
              : quote
                ? `Cancel & refund ${formatCurrency(quote.firmRefundCents)}`
                : "Cancel booking"}
          </Button>
        </div>
      </div>
    </div>
  );
}
