import { APP_NAME, CONTACT_EMAIL } from "@/lib/constants";
import { SITE_URL } from "@/lib/seo/site";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type EmailBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "list"; items: string[] }
  | { type: "details"; rows: Array<{ label: string; value: string }> };

export type BrandedEmailInput = {
  /** Hidden inbox preview line. */
  preheader?: string;
  greeting: string;
  blocks: EmailBlock[];
  cta?: { label: string; url: string };
  /** Highlighted security footer (account-change notices). */
  securityNotice?: string;
};

export type RenderedEmail = { html: string; text: string };

const NAVY = "#14213d";
const GOLD = "#b8892b";
const BODY_TEXT = "#1f2937";
const MUTED = "#6b7280";

function blockHtml(block: EmailBlock): string {
  switch (block.type) {
    case "paragraph":
      return `<p style="margin:0 0 16px;line-height:1.55;">${escapeHtml(block.text)}</p>`;
    case "heading":
      return `<p style="margin:24px 0 8px;font-weight:700;color:${NAVY};">${escapeHtml(block.text)}</p>`;
    case "list":
      return `<ul style="margin:0 0 16px;padding-left:20px;line-height:1.55;">${block.items
        .map((item) => `<li style="margin-bottom:6px;">${escapeHtml(item)}</li>`)
        .join("")}</ul>`;
    case "details":
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 16px;border-collapse:collapse;">${block.rows
        .map(
          (row) =>
            `<tr><td style="padding:6px 12px 6px 0;vertical-align:top;color:${MUTED};white-space:nowrap;">${escapeHtml(row.label)}</td><td style="padding:6px 0;vertical-align:top;">${escapeHtml(row.value)}</td></tr>`
        )
        .join("")}</table>`;
  }
}

function blockText(block: EmailBlock): string {
  switch (block.type) {
    case "paragraph":
      return block.text;
    case "heading":
      return block.text.toUpperCase();
    case "list":
      return block.items.map((item) => `- ${item}`).join("\n");
    case "details":
      return block.rows.map((row) => `${row.label}: ${row.value}`).join("\n");
  }
}

/**
 * Shared layout for transactional mail from info@. All strings are treated as
 * plain text and escaped; the logo footer is appended later by the sender.
 */
export function renderBrandedEmail(input: BrandedEmailInput): RenderedEmail {
  const preheader = input.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preheader)}</div>`
    : "";
  const cta = input.cta
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(input.cta.url)}" style="display:inline-block;background:${NAVY};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:6px;">${escapeHtml(input.cta.label)}</a></p>`
    : "";
  const security = input.securityNotice
    ? `<p style="margin:24px 0 0;padding:12px 16px;background:#fff7e6;border-left:4px solid ${GOLD};line-height:1.5;"><strong>${escapeHtml(input.securityNotice)}</strong></p>`
    : "";

  const html = `${preheader}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:${BODY_TEXT};">
  <tr>
    <td style="background:${NAVY};padding:16px 24px;border-radius:8px 8px 0 0;">
      <a href="${SITE_URL}" style="color:#ffffff;text-decoration:none;font-size:18px;font-weight:700;">${APP_NAME}</a>
    </td>
  </tr>
  <tr>
    <td style="padding:24px;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 8px 8px;">
      <p style="margin:0 0 16px;">${escapeHtml(input.greeting)}</p>
      ${input.blocks.map(blockHtml).join("\n      ")}
      ${cta}
      ${security}
      <p style="margin:24px 0 0;line-height:1.5;">Best regards,<br/>${APP_NAME}<br/><a href="mailto:${CONTACT_EMAIL}" style="color:${NAVY};">${CONTACT_EMAIL}</a><br/><a href="${SITE_URL}" style="color:${NAVY};">nevadaappearances.com</a></p>
    </td>
  </tr>
</table>`;

  const textParts = [
    input.greeting,
    ...input.blocks.map(blockText),
    input.cta ? `${input.cta.label}: ${input.cta.url}` : "",
    input.securityNotice ?? "",
    `Best regards,\n${APP_NAME}\n${CONTACT_EMAIL}\n${SITE_URL}`,
  ].filter(Boolean);

  return { html, text: textParts.join("\n\n") };
}
