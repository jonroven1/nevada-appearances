import { readFileSync } from "node:fs";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

function loadEnvLocal() {
  try {
    const raw = readFileSync(".env.local", "utf8");
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // ignore
  }
}

loadEnvLocal();

const requestId = process.argv[2];
if (!requestId) {
  console.error("Usage: node scripts/send-match-emails.mjs <requestId>");
  process.exit(1);
}

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
const storageBucket =
  process.env.FIREBASE_STORAGE_BUCKET ||
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  `${projectId}.appspot.com`;

if (!projectId || !clientEmail || !privateKey) {
  console.error("Missing Firebase Admin credentials in env");
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    storageBucket,
  });
}

const db = getFirestore();
const CONTACT_EMAIL = "info@nevadaappearances.com";
const appUrl = (
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
  "https://nevadaappearances.com"
);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCurrency(cents) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

function formatDate(date) {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${formatted.replace(/[\u202f\u00a0]/g, " ")} PT`;
}

function formatFullName(first, last) {
  return [first, last].filter(Boolean).join(" ").trim();
}

// Mirrors src/lib/email-footer.ts (this script can't import TypeScript).
const EMAIL_LOGO_FOOTER = `<!-- nv-email-logo-footer -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:32px;border-top:1px solid #e5e7eb;padding-top:16px;">
  <tr>
    <td>
      <a href="https://nevadaappearances.com" style="text-decoration:none;">
        <img src="https://nevadaappearances.com/logo.png" alt="Nevada Appearances" width="180" height="29" style="display:block;width:180px;max-width:100%;height:auto;border:0;outline:none;" />
      </a>
    </td>
  </tr>
</table>`;

async function sendSupportEmail({ to, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false, skipped: "no RESEND_API_KEY" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `Nevada Appearances <${CONTACT_EMAIL}>`,
      reply_to: CONTACT_EMAIL,
      to: [to],
      subject,
      html: `${html.trimEnd()}\n${EMAIL_LOGO_FOOTER}`,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    return { sent: false, error: `Resend ${res.status}: ${body.slice(0, 200)}` };
  }
  return { sent: true };
}

const requestRef = db.collection("appearance_requests").doc(requestId);
const claimed = await db.runTransaction(async (tx) => {
  const snap = await tx.get(requestRef);
  if (!snap.exists) throw new Error("Request not found");
  const data = snap.data();
  if (data.status !== "matched") throw new Error(`Status is ${data.status}, not matched`);
  if (data.matchEmailsSentAt) return false;
  tx.update(requestRef, {
    matchEmailsSentAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return true;
});

if (!claimed) {
  console.log("Emails already sent (matchEmailsSentAt set). Skipping.");
  process.exit(0);
}

const appearance = (await requestRef.get()).data();
const [firmSnap, attorneySnap] = await Promise.all([
  db.collection("users").doc(appearance.firmId).get(),
  db.collection("users").doc(appearance.attorneyId).get(),
]);
const firm = firmSnap.data() || {};
const attorney = attorneySnap.data() || {};

const hearing = appearance.hearingDate?.toDate?.() ?? null;
const caseLabel =
  [appearance.caseNumber, appearance.caseName].filter(Boolean).join(" — ") ||
  requestId;
const mode = appearance.isRemote ? "Remote" : "In person";
const hearingSummary = [
  appearance.hearingType || appearance.appearanceType,
  mode,
  hearing ? formatDate(hearing) : null,
  appearance.county,
  appearance.court,
  appearance.department ? `Dept ${appearance.department}` : null,
]
  .filter(Boolean)
  .join(" · ");

const locationLines = [
  appearance.address,
  [appearance.court, appearance.county].filter(Boolean).join(", "),
  appearance.department ? `Department ${appearance.department}` : "",
].filter(Boolean);

const bucket = getStorage().bucket();
const attachments = [];
for (const item of appearance.attachments || []) {
  if (!item?.storagePath) {
    attachments.push({ name: item?.name || "Document" });
    continue;
  }
  try {
    const [url] = await bucket.file(item.storagePath).getSignedUrl({
      action: "read",
      expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    attachments.push({ name: item.name || "Document", url });
  } catch (err) {
    console.warn("signed url failed", item.storagePath, err.message);
    attachments.push({ name: item.name || "Document" });
  }
}

const attachmentHtml =
  attachments.length === 0
    ? "<li>None uploaded</li>"
    : attachments
        .map((f) =>
          f.url
            ? `<li><a href="${escapeHtml(f.url)}">${escapeHtml(f.name)}</a></li>`
            : `<li>${escapeHtml(f.name)}</li>`
        )
        .join("");

const notes = (appearance.notes || "").trim();
const details = `
  <ul>
    <li><strong>Case:</strong> ${escapeHtml(caseLabel)}</li>
    <li><strong>Hearing:</strong> ${escapeHtml(hearingSummary)}</li>
    ${appearance.caseType ? `<li><strong>Case type:</strong> ${escapeHtml(appearance.caseType)}</li>` : ""}
    ${locationLines.length ? `<li><strong>Location:</strong><br />${locationLines.map(escapeHtml).join("<br />")}</li>` : ""}
  </ul>
  ${notes ? `<p><strong>Notes from the hiring firm:</strong></p><p>${escapeHtml(notes).replace(/\n/g, "<br />")}</p>` : ""}
  <p><strong>Documents:</strong></p>
  <ul>${attachmentHtml}</ul>
  <p><a href="${appUrl}/requests/${requestId}">Open this appearance in Nevada Appearances</a></p>
`;

const firmEmail = firm.email;
const attorneyEmail = attorney.email;
const attorneyName =
  appearance.attorneyName ||
  formatFullName(attorney.firstName, attorney.lastName) ||
  "Appearance attorney";
const firmName =
  appearance.firmName || firm.firmName || formatFullName(firm.firstName, firm.lastName) || "Hiring firm";
const firmContact =
  formatFullName(firm.firstName, firm.lastName) || firmName;

if (firmEmail) {
  const firmResult = await sendSupportEmail({
    to: firmEmail,
    subject: `Matched: ${caseLabel} — contact your appearance attorney`,
    html: `
      <p>Hi ${escapeHtml(firmName)},</p>
      <p>Your appearance request is matched. Payment of <strong>${escapeHtml(formatCurrency(appearance.totalCents || appearance.budgetCents || 0))}</strong> succeeded.</p>
      <p><strong>Appearance attorney contact</strong></p>
      <ul>
        <li><strong>Name:</strong> ${escapeHtml(attorneyName)}</li>
        ${attorneyEmail ? `<li><strong>Email:</strong> <a href="mailto:${escapeHtml(attorneyEmail)}">${escapeHtml(attorneyEmail)}</a></li>` : ""}
        ${attorney.phone ? `<li><strong>Phone:</strong> ${escapeHtml(attorney.phone)}</li>` : ""}
        ${attorney.barNumber ? `<li><strong>State Bar #:</strong> ${escapeHtml(attorney.barNumber)}</li>` : ""}
      </ul>
      ${details}
      <p>Best regards,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
  console.log("firm email", firmResult);
}

if (attorneyEmail) {
  const attyResult = await sendSupportEmail({
    to: attorneyEmail,
    subject: `You're matched: ${caseLabel} — hiring firm contact`,
    html: `
      <p>Hi ${escapeHtml(attorneyName.split(/\s+/)[0] || "counsel")},</p>
      <p>You're matched on this appearance. Your payout is <strong>${escapeHtml(formatCurrency(appearance.budgetCents || 0))}</strong> (100% of the posted fee).</p>
      <p><strong>Hiring firm contact</strong></p>
      <ul>
        <li><strong>Firm:</strong> ${escapeHtml(firmName)}</li>
        <li><strong>Contact:</strong> ${escapeHtml(firmContact)}</li>
        ${firmEmail ? `<li><strong>Email:</strong> <a href="mailto:${escapeHtml(firmEmail)}">${escapeHtml(firmEmail)}</a></li>` : ""}
        ${firm.phone ? `<li><strong>Phone:</strong> ${escapeHtml(firm.phone)}</li>` : ""}
      </ul>
      ${details}
      <p>Thank you,<br/>Nevada Appearances<br/>${CONTACT_EMAIL}</p>
    `,
  });
  console.log("attorney email", attyResult);
}

console.log("done", requestId);
