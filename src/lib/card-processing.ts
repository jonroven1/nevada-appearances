/**
 * Pass-through of Stripe's standard US card processing cost (2.9% + $0.30).
 * Charged on every card payment (credit, debit, prepaid, Apple Pay) so the
 * platform stays whole after Stripe's fee. Not a share of the attorney fee.
 */

export const CARD_PROCESSING_PERCENT = 0.029;
export const CARD_PROCESSING_FIXED_CENTS = 30;

export type CardFunding = "credit" | "debit" | "prepaid" | "unknown" | string;

/** Estimated Stripe processing cost on `baseCents` (2.9% + $0.30). */
export function calculateCardProcessingFeeCents(baseCents: number): number {
  if (baseCents <= 0) return 0;
  return (
    Math.round(baseCents * CARD_PROCESSING_PERCENT) + CARD_PROCESSING_FIXED_CENTS
  );
}

export const CARD_PROCESSING_DISCLOSURE =
  "Card processing is a pass-through of Stripe's card fee (about 2.9% + $0.30). It is not a share of the attorney fee.";
