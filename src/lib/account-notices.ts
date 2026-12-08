import { CONTACT_EMAIL } from "@/lib/constants";
import { appUrl, sendBrandedEmail } from "@/lib/email";
import {
  renderBrandedEmail,
  type EmailBlock,
  type RenderedEmail,
} from "@/lib/email-layout";
import type { UserRole } from "@/lib/types";

export const SECURITY_NOTICE_LINE = `If this wasn't you, reply to this email or contact ${CONTACT_EMAIL} right away.`;

export type BuiltEmail = { subject: string; email: RenderedEmail };

export type ChangeRow = { label: string; from?: string; to?: string };

const PACIFIC = "America/Los_Angeles";

/** "Thursday, December 3, 2026 at 3:43 PM PT" */
export function formatPacificTime(date: Date): string {
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${day} at ${time} PT`;
}

function greetingFor(firstName?: string | null): string {
  const name = firstName?.trim();
  return `Hi ${name || "there"},`;
}

function clip(value: string, max = 300): string {
  const trimmed = value.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

/** Rows without `from` show only the new value; rows with neither say "Updated". */
function changeRowValue(row: ChangeRow): string {
  if (row.from === undefined && row.to === undefined) return "Updated";
  const to = row.to?.trim() ? clip(row.to) : "(empty)";
  if (row.from === undefined) return to;
  const from = row.from.trim() ? clip(row.from) : "(empty)";
  return `${from} → ${to}`;
}

function accountNotice(input: {
  subject: string;
  firstName?: string | null;
  summary: string;
  occurredAt: Date;
  changes?: ChangeRow[];
  extra?: EmailBlock[];
  cta?: { label: string; url: string };
}): BuiltEmail {
  const blocks: EmailBlock[] = [{ type: "paragraph", text: input.summary }];
  const rows = [
    ...(input.changes ?? []).map((row) => ({
      label: row.label,
      value: changeRowValue(row),
    })),
    { label: "When", value: formatPacificTime(input.occurredAt) },
  ];
  blocks.push({ type: "details", rows });
  blocks.push(...(input.extra ?? []));

  return {
    subject: input.subject,
    email: renderBrandedEmail({
      preheader: input.summary,
      greeting: greetingFor(input.firstName),
      blocks,
      cta: input.cta,
      securityNotice: SECURITY_NOTICE_LINE,
    }),
  };
}

// ---------------------------------------------------------------------------
// Welcome
// ---------------------------------------------------------------------------

export function buildWelcomeEmail(input: {
  role: UserRole;
  firstName?: string | null;
}): BuiltEmail {
  const base = appUrl();
  if (input.role === "firm") {
    return {
      subject: "Welcome to Nevada Appearances",
      email: renderBrandedEmail({
        preheader: "Your hiring account is ready — post your first appearance.",
        greeting: greetingFor(input.firstName),
        blocks: [
          {
            type: "paragraph",
            text: "Welcome to Nevada Appearances. Your hiring account is ready, and you can post your first appearance request now.",
          },
          { type: "heading", text: "Post your first appearance" },
          {
            type: "list",
            items: [
              "From your dashboard, choose New request.",
              "Enter the court, department, hearing date and time, and case details.",
              "Pick a fee tier and attach any instructions or documents.",
              "Appearance attorneys who cover that county are alerted right away. You'll get an email when one accepts.",
            ],
          },
          { type: "heading", text: "Add a payment method" },
          {
            type: "paragraph",
            text: "Save a card on your Profile page under Payment method. Your card is stored securely by Stripe, and you're only charged when an attorney accepts your request.",
          },
          {
            type: "paragraph",
            text: `Need help with your first request or your card? Reply to this email or write to ${CONTACT_EMAIL} and we'll walk you through it.`,
          },
        ],
        cta: { label: "Post your first appearance", url: `${base}/requests/new` },
      }),
    };
  }

  return {
    subject: "Welcome to Nevada Appearances",
    email: renderBrandedEmail({
      preheader: "Your appearance attorney account is in review.",
      greeting: greetingFor(input.firstName),
      blocks: [
        {
          type: "paragraph",
          text: "Welcome to Nevada Appearances. Thanks for joining as appearance counsel.",
        },
        { type: "heading", text: "What happens next" },
        {
          type: "paragraph",
          text: "Our team checks your bar number against the State Bar of Nevada directory, usually within one business day. We'll email you as soon as your account is approved.",
        },
        { type: "heading", text: "Complete your profile and county coverage" },
        {
          type: "paragraph",
          text: "On your Profile page, confirm the counties you cover for in-person appearances, add counties for remote appearances, and fill in your courts, practice area, default fee, and bio. A complete profile helps hiring firms choose you.",
        },
        { type: "heading", text: "How alerts work" },
        {
          type: "paragraph",
          text: "When a firm posts an appearance in one of your coverage counties, we email you (and text you if you opted in to SMS alerts) with the details and a link to accept. The first approved attorney to accept gets the job. You can change your counties at any time on your Profile page.",
        },
        { type: "heading", text: "You keep 100% of the fee" },
        {
          type: "paragraph",
          text: "The hiring firm pays the booking fee, so you keep 100% of the posted appearance fee. You'll connect payouts through Stripe when you accept your first job — it takes about 3 minutes.",
        },
      ],
      cta: { label: "Complete your profile", url: `${base}/profile` },
    }),
  };
}

// ---------------------------------------------------------------------------
// Account-change notices
// ---------------------------------------------------------------------------

export function buildEmailChangedNotice(input: {
  firstName?: string | null;
  oldEmail: string;
  newEmail: string;
  occurredAt: Date;
  recipient: "old" | "new";
}): BuiltEmail {
  return accountNotice({
    subject: "Your Nevada Appearances email address was changed",
    firstName: input.firstName,
    summary:
      input.recipient === "old"
        ? "The sign-in email address for your Nevada Appearances account was changed. You will no longer receive account email at this address."
        : "This address is now the sign-in email for your Nevada Appearances account.",
    occurredAt: input.occurredAt,
    changes: [{ label: "Email", from: input.oldEmail, to: input.newEmail }],
  });
}

export function buildPasswordChangedNotice(input: {
  firstName?: string | null;
  occurredAt: Date;
}): BuiltEmail {
  return accountNotice({
    subject: "Your Nevada Appearances password was changed",
    firstName: input.firstName,
    summary:
      "The password for your Nevada Appearances account was changed (or reset). Other signed-in sessions were signed out.",
    occurredAt: input.occurredAt,
  });
}

export function buildPasswordResetRequestedNotice(input: {
  firstName?: string | null;
  occurredAt: Date;
  /** Requests represented by this notice (≥ 1). */
  attempts: number;
  windowStartedAt?: Date;
}): BuiltEmail {
  const changes: ChangeRow[] =
    input.attempts > 1
      ? [
          {
            label: "Requests",
            to: input.windowStartedAt
              ? `${input.attempts} since ${formatPacificTime(input.windowStartedAt)}`
              : String(input.attempts),
          },
        ]
      : [];
  return accountNotice({
    subject: "Password reset requested for your Nevada Appearances account",
    firstName: input.firstName,
    summary: "Someone requested a password reset for your Nevada Appearances account.",
    occurredAt: input.occurredAt,
    changes,
    extra: [
      {
        type: "paragraph",
        text: "If you asked for this, use the separate reset email to choose a new password. If you didn't, you can ignore that email — your password has not been changed.",
      },
    ],
  });
}

export function buildProfileUpdatedNotice(input: {
  firstName?: string | null;
  role: UserRole;
  changes: ChangeRow[];
  occurredAt: Date;
}): BuiltEmail {
  const what =
    input.role === "firm" ? "profile and firm information were" : "profile was";
  return accountNotice({
    subject: `Your Nevada Appearances ${input.role === "firm" ? "firm profile" : "profile"} was updated`,
    firstName: input.firstName,
    summary:
      input.changes.length > 0
        ? `Your ${what} updated. Here's what changed:`
        : `Your ${what} updated.`,
    occurredAt: input.occurredAt,
    changes: input.changes,
    cta: { label: "Review your profile", url: `${appUrl()}/profile` },
  });
}

export function buildCoverageUpdatedNotice(input: {
  firstName?: string | null;
  changes: ChangeRow[];
  occurredAt: Date;
}): BuiltEmail {
  return accountNotice({
    subject: "Your Nevada Appearances county coverage was updated",
    firstName: input.firstName,
    summary:
      "Your county coverage was updated. Job alerts now follow these counties:",
    occurredAt: input.occurredAt,
    changes: input.changes,
    cta: { label: "Review your coverage", url: `${appUrl()}/profile` },
  });
}

export type PaymentMethodAction = "added" | "updated" | "removed";

export function buildPaymentMethodNotice(input: {
  firstName?: string | null;
  action: PaymentMethodAction;
  /** e.g. "Visa ending in 4242" — never a full number. */
  cardLabel?: string;
  occurredAt: Date;
}): BuiltEmail {
  const verb =
    input.action === "added"
      ? "added to"
      : input.action === "updated"
        ? "changed on"
        : "removed from";
  const subjectVerb =
    input.action === "added" ? "added" : input.action === "updated" ? "changed" : "removed";
  const summary =
    input.action === "updated"
      ? "A new payment method was saved and set as the default for your Nevada Appearances account."
      : `A payment method was ${verb} your Nevada Appearances account.`;
  return accountNotice({
    subject: `Payment method ${subjectVerb} on your Nevada Appearances account`,
    firstName: input.firstName,
    summary,
    occurredAt: input.occurredAt,
    changes: input.cardLabel ? [{ label: "Card", to: input.cardLabel }] : [],
  });
}

export function buildRoleChangedNotice(input: {
  firstName?: string | null;
  fromRole: string;
  toRole: string;
  occurredAt: Date;
}): BuiltEmail {
  return accountNotice({
    subject: "Your Nevada Appearances account role was changed",
    firstName: input.firstName,
    summary: "The role on your Nevada Appearances account was changed by an administrator.",
    occurredAt: input.occurredAt,
    changes: [{ label: "Role", from: input.fromRole, to: input.toRole }],
  });
}

export function buildAccountDeletedNotice(input: {
  firstName?: string | null;
  occurredAt: Date;
}): BuiltEmail {
  return accountNotice({
    subject: "Your Nevada Appearances account has been deleted",
    firstName: input.firstName,
    summary:
      "Your Nevada Appearances account and related profile data were deleted. You can no longer sign in with that account; you're welcome to create a new one anytime.",
    occurredAt: input.occurredAt,
  });
}

export function buildAttorneyVerificationEmail(input: {
  firstName?: string | null;
  decision: "approved" | "rejected";
  rejectionReason?: string;
  occurredAt: Date;
}): BuiltEmail {
  if (input.decision === "approved") {
    return {
      subject: "Nevada Appearances — account approved",
      email: renderBrandedEmail({
        preheader: "You can accept appearance requests now.",
        greeting: greetingFor(input.firstName || "counsel"),
        blocks: [
          {
            type: "paragraph",
            text: "Your appearance attorney account has been approved after review of your State Bar of Nevada record.",
          },
          {
            type: "paragraph",
            text: "You can browse open appearance requests now. Connect payouts when you accept your first job — about 3 minutes — and keep 100% of the posted fee.",
          },
          {
            type: "details",
            rows: [{ label: "Approved", value: formatPacificTime(input.occurredAt) }],
          },
        ],
        cta: { label: "Go to your dashboard", url: `${appUrl()}/dashboard` },
      }),
    };
  }

  const reason = input.rejectionReason?.trim();
  return {
    subject: "Nevada Appearances — account not approved",
    email: renderBrandedEmail({
      greeting: greetingFor(input.firstName || "counsel"),
      blocks: [
        {
          type: "paragraph",
          text: "We were unable to approve your appearance attorney account at this time.",
        },
        {
          type: "details",
          rows: [
            ...(reason ? [{ label: "Reason", value: reason }] : []),
            { label: "Reviewed", value: formatPacificTime(input.occurredAt) },
          ],
        },
        {
          type: "paragraph",
          text: `If you have questions or updated information, reply to this email or contact ${CONTACT_EMAIL}.`,
        },
      ],
    }),
  };
}

// ---------------------------------------------------------------------------
// Delivery
// ---------------------------------------------------------------------------

/**
 * Send a built email and swallow every failure. Account actions must never
 * fail because a notice could not be delivered.
 */
export async function deliverAccountEmail(
  to: string | null | undefined,
  built: BuiltEmail,
  context: string
): Promise<boolean> {
  const address = to?.trim();
  if (!address || !address.includes("@")) {
    console.warn(`[account-email] ${context}: no recipient address; skipped`);
    return false;
  }
  try {
    const result = await sendBrandedEmail({
      to: address,
      subject: built.subject,
      email: built.email,
    });
    if (result.sent) return true;
    if (result.error) {
      console.error(`[account-email] ${context}: send failed: ${result.error}`);
    } else {
      console.warn(`[account-email] ${context}: skipped: ${result.skipped ?? "unknown"}`);
    }
    return false;
  } catch (err) {
    console.error(`[account-email] ${context}: send threw`, err);
    return false;
  }
}
