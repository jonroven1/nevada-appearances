import type Stripe from "stripe";
import { formatFullName } from "@/lib/utils";
import { getStripe } from "@/lib/stripe/server";

export function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3001"
  );
}

export function isStripeTransfersActive(account: {
  configuration?: {
    recipient?: {
      capabilities?: {
        stripe_balance?: {
          stripe_transfers?: { status?: string } | null;
        } | null;
      } | null;
    } | null;
  } | null;
}): boolean {
  return (
    account.configuration?.recipient?.capabilities?.stripe_balance
      ?.stripe_transfers?.status === "active"
  );
}

function taxIdRequirementStillDue(account: Stripe.Account): boolean {
  const due = [
    ...(account.requirements?.currently_due ?? []),
    ...(account.requirements?.eventually_due ?? []),
    ...(account.requirements?.past_due ?? []),
  ];
  return due.some(
    (item) =>
      item.includes("id_number") ||
      item.includes("tax_id") ||
      item.includes("ssn") ||
      item.includes("individual.verification") ||
      item.includes("company.tax_id")
  );
}

/**
 * Tax ID (SSN/EIN) collected for year-end 1099 filing via Stripe.
 * Capability can be "active" before Stripe has actually collected SSN/EIN —
 * also require that no tax-ID requirement remains due.
 */
export function isTaxReportingReady(account: Stripe.Account): boolean {
  if (account.capabilities?.tax_reporting_us_1099_misc !== "active") {
    return false;
  }
  return !taxIdRequirementStillDue(account);
}

export function taxReportingNeedsInfo(account: Stripe.Account): boolean {
  return taxIdRequirementStillDue(account);
}

/**
 * Request Stripe's 1099 capability so Connect onboarding collects SSN (individual)
 * or EIN/TIN (business). We never store tax IDs in Firestore — Stripe holds them
 * for year-end 1099 filing.
 */
export async function ensureTaxReportingCapability(accountId: string) {
  const stripe = getStripe();
  return stripe.accounts.update(accountId, {
    capabilities: {
      tax_reporting_us_1099_misc: { requested: true },
    },
  });
}

export async function retrieveAccountTaxStatus(accountId: string) {
  const stripe = getStripe();
  return stripe.accounts.retrieve(accountId);
}

export async function createRecipientAccount(input: {
  email: string;
  displayName: string;
  uid: string;
}) {
  const stripe = getStripe();

  const account = await stripe.v2.core.accounts.create({
    contact_email: input.email,
    display_name: input.displayName,
    defaults: {
      responsibilities: {
        fees_collector: "application",
        losses_collector: "application",
      },
    },
    dashboard: "express",
    // Appearance attorneys are individuals/sole practitioners. Declaring the
    // entity type up front stops Stripe onboarding from collecting full company
    // details (registered business name, EIN, business address). Stripe then
    // asks only for personal info + SSN for 1099s.
    identity: { country: "us", entity_type: "individual" },
    configuration: {
      recipient: {
        capabilities: {
          stripe_balance: {
            stripe_transfers: { requested: true },
          },
        },
      },
    },
    metadata: { firebaseUid: input.uid },
    include: ["configuration.recipient", "identity", "requirements"],
  });

  // Collect SSN/EIN during the same onboarding flow for year-end 1099s.
  await ensureTaxReportingCapability(account.id);

  return account;
}

export async function retrieveRecipientAccount(accountId: string) {
  const stripe = getStripe();
  return stripe.v2.core.accounts.retrieve(accountId, {
    include: ["configuration.recipient", "identity", "requirements"],
  });
}

export async function createConnectOnboardingLink(
  accountId: string,
  options?: { returnPath?: string; refreshPath?: string }
) {
  const stripe = getStripe();
  const appUrl = getAppUrl();
  const returnPath = options?.returnPath ?? "/earnings?connect=return";
  const refreshPath = options?.refreshPath ?? "/earnings?connect=refresh";

  // Collect currently + eventually due requirements (includes tax ID / SSN when
  // the 1099 capability is requested) so attorneys aren't surprised later.
  return stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${appUrl}${refreshPath.startsWith("/") ? refreshPath : `/${refreshPath}`}`,
    return_url: `${appUrl}${returnPath.startsWith("/") ? returnPath : `/${returnPath}`}`,
    type: "account_onboarding",
    collection_options: {
      fields: "eventually_due",
    },
  });
}

export async function createConnectLoginLink(accountId: string) {
  const stripe = getStripe();
  return stripe.accounts.createLoginLink(accountId);
}

/**
 * Client secret for Connect embedded components (in-app SSN/EIN + bank setup).
 * Secrets are single-use and short-lived — create a new session on every fetch.
 */
export async function createConnectAccountSession(accountId: string) {
  const stripe = getStripe();
  return stripe.accountSessions.create({
    account: accountId,
    components: {
      account_onboarding: {
        enabled: true,
        features: {
          // Collect bank account details inside the embedded form.
          external_account_collection: true,
        },
      },
      account_management: {
        enabled: true,
        features: {
          external_account_collection: true,
        },
      },
      notification_banner: {
        enabled: true,
        features: {
          external_account_collection: true,
        },
      },
    },
  });
}

export function attorneyDisplayName(user: {
  firstName?: string;
  lastName?: string;
  displayName?: string;
  email?: string;
}) {
  return (
    formatFullName(user.firstName, user.lastName) ||
    user.displayName ||
    user.email ||
    "Appearance attorney"
  );
}
