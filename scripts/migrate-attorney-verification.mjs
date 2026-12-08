/**
 * One-shot migration: set verificationStatus on attorneys_public.
 *
 * Mapping:
 *   verified === true  → approved (legacy admin/auto mark — review list in PR)
 *   otherwise          → pending
 *
 * Usage (from repo root, with GOOGLE_APPLICATION_CREDENTIALS or
 * FIREBASE_* env like the app):
 *   node scripts/migrate-attorney-verification.mjs --dry-run
 *   node scripts/migrate-attorney-verification.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const dryRun = process.argv.includes("--dry-run");

function loadDotEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i);
    if (process.env[k]) continue;
    let v = t.slice(i + 1);
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    process.env[k] = v.replace(/\\n/g, "\n");
  }
}

function init() {
  if (getApps().length) return;
  loadDotEnvLocal();
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY");
  }
  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

init();
const db = getFirestore();

const snap = await db.collection("attorneys_public").get();
const summary = { pending: [], approved: [], skipped: [], unsure: [] };

for (const doc of snap.docs) {
  const data = doc.data();
  if (data.verificationStatus === "pending" || data.verificationStatus === "approved" || data.verificationStatus === "rejected") {
    summary.skipped.push({ uid: doc.id, status: data.verificationStatus });
    continue;
  }

  const legacyVerified = data.verified === true;
  const next = legacyVerified ? "approved" : "pending";

  if (legacyVerified && !data.barVerifiedAt && !data.barStatus) {
    summary.unsure.push({
      uid: doc.id,
      barNumber: data.barNumber ?? null,
      note: "verified:true without barVerifiedAt/barStatus — may have been auto-set by old /api/bar/verify",
    });
  }

  if (next === "approved") summary.approved.push(doc.id);
  else summary.pending.push(doc.id);

  if (!dryRun) {
    await doc.ref.update({
      verificationStatus: next,
      verified: next === "approved",
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
}

console.log(JSON.stringify({ dryRun, counts: {
  pending: summary.pending.length,
  approved: summary.approved.length,
  skipped: summary.skipped.length,
  unsure: summary.unsure.length,
}, ...summary }, null, 2));
