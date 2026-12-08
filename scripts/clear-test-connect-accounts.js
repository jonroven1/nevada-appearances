/**
 * Clear test-mode Stripe Connect fields so attorneys can re-onboard in live mode.
 *
 * Usage:
 *   node scripts/clear-test-connect-accounts.js
 *   DRY_RUN=1 node scripts/clear-test-connect-accounts.js
 */
const { initializeApp, getApps, cert } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const fs = require("fs");
const path = require("path");

function loadEnvLocal() {
  const envPath = path.join(__dirname, "..", ".env.local");
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvLocal();

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    "Missing FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY in .env.local"
  );
  process.exit(1);
}

if (!getApps().length) {
  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

const db = getFirestore();
const dryRun = process.env.DRY_RUN === "1";

async function main() {
  const snap = await db
    .collection("users")
    .where("stripeConnectAccountId", "!=", null)
    .get();

  console.log(`users_with_connect ${snap.size}`);
  if (snap.empty) return;

  let batch = db.batch();
  let n = 0;
  for (const doc of snap.docs) {
    const data = doc.data();
    console.log(`- ${data.email} ${data.stripeConnectAccountId}`);
    if (dryRun) continue;
    batch.update(doc.ref, {
      stripeConnectAccountId: FieldValue.delete(),
      stripeConnectPayoutsEnabled: false,
      stripeConnectTaxReportingReady: false,
      updatedAt: FieldValue.serverTimestamp(),
    });
    n += 1;
    if (n % 400 === 0) {
      await batch.commit();
      batch = db.batch();
    }
  }
  if (!dryRun && n % 400 !== 0) await batch.commit();
  console.log(dryRun ? `dry_run ${snap.size}` : `cleared ${n}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
