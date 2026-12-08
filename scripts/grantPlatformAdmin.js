/**
 * Grant platform admin (isAdmin: true) on users/{uid} by email.
 *
 * Usage:
 *   node scripts/grantPlatformAdmin.js jonroven@gmail.com
 *   DRY_RUN=1 node scripts/grantPlatformAdmin.js jonroven@gmail.com
 */
const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

function loadEnvLocal() {
  const envPath = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(envPath)) return;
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

const emailArg = process.argv[2];
if (!emailArg) {
  console.error("Usage: node scripts/grantPlatformAdmin.js <email>");
  process.exit(1);
}

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!projectId || !clientEmail || !privateKey) {
  console.error("Missing FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY in .env.local");
  process.exit(1);
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
  });
}

const db = admin.firestore();
const dryRun = process.env.DRY_RUN === "1";
const targetEmail = emailArg.toLowerCase().trim();

async function main() {
  const snap = await db
    .collection("users")
    .where("email", "==", targetEmail)
    .limit(5)
    .get();

  if (snap.empty) {
    console.error(`No user found with email ${targetEmail}`);
    process.exit(1);
  }

  if (snap.size > 1) {
    console.warn(`Multiple users (${snap.size}) share email ${targetEmail}; updating all.`);
  }

  for (const doc of snap.docs) {
    const data = doc.data();
    console.log(`User ${doc.id} (${data.email}) role=${data.role} isAdmin=${Boolean(data.isAdmin)}`);

    if (dryRun) {
      console.log("[DRY_RUN] Would set isAdmin: true");
      continue;
    }

    await doc.ref.update({
      isAdmin: true,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`Granted platform admin to ${doc.id}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
