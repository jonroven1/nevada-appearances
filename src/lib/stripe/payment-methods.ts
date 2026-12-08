import type Stripe from "stripe";

/**
 * Firm payment methods we accept when saving a method for later charges.
 * Apple Pay is a wallet over `card` (shown via Payment Element wallets).
 * Debit/prepaid cards are included under `card`.
 */
export const FIRM_ALLOWED_PAYMENT_METHOD_TYPES = ["card"] as const;

export type FirmAllowedPaymentMethodType =
  (typeof FIRM_ALLOWED_PAYMENT_METHOD_TYPES)[number];

/** Display order for the Payment Element (Apple Pay first when available). */
export const FIRM_PAYMENT_METHOD_ORDER = ["apple_pay", "card"] as const;

const EXCLUDABLE_PAYMENT_METHOD_TYPES = [
  "acss_debit",
  "affirm",
  "afterpay_clearpay",
  "alipay",
  "alma",
  "amazon_pay",
  "au_becs_debit",
  "bacs_debit",
  "bancontact",
  "billie",
  "bizum",
  "blik",
  "boleto",
  "card",
  "cashapp",
  "crypto",
  "customer_balance",
  "eps",
  "fpx",
  "giropay",
  "grabpay",
  "ideal",
  "kakao_pay",
  "klarna",
  "konbini",
  "kr_card",
  "mb_way",
  "mobilepay",
  "multibanco",
  "naver_pay",
  "nz_bank_account",
  "oxxo",
  "p24",
  "pay_by_bank",
  "payco",
  "paynow",
  "paypal",
  "payto",
  "pix",
  "promptpay",
  "revolut_pay",
  "samsung_pay",
  "satispay",
  "scalapay",
  "sepa_debit",
  "sofort",
  "sunbit",
  "swish",
  "twint",
  "upi",
  "us_bank_account",
  "wechat_pay",
  "zip",
] as const satisfies ReadonlyArray<Stripe.SetupIntentCreateParams.ExcludedPaymentMethodType>;

const allowed = new Set<string>(FIRM_ALLOWED_PAYMENT_METHOD_TYPES);

/** Everything Stripe can exclude except the firm-allowed types. */
export const FIRM_EXCLUDED_PAYMENT_METHOD_TYPES =
  EXCLUDABLE_PAYMENT_METHOD_TYPES.filter(
    (type) => !allowed.has(type)
  ) as Stripe.SetupIntentCreateParams.ExcludedPaymentMethodType[];
