#!/usr/bin/env node
/**
 * Seeds the Firebase emulators with a hiring firm and an appearance attorney
 * whose data is deliberately long (emails, firm names, case names) so the
 * mobile overflow check exercises the worst case.
 *
 *   firebase emulators:start --only auth,firestore --project demo-nv
 *   node scripts/seed-overflow-emulator.mjs
 *
 * Accounts (password "overflow-check-1"):
 *   firm.overflow@example.test, attorney.overflow@example.test
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";

const projectId = process.env.FIREBASE_PROJECT_ID ?? "demo-nv";
initializeApp({ projectId });
const auth = getAuth();
const db = getFirestore();

const SEED_PASSWORD = "overflow-check-1";
const SEED_ACCOUNTS = {
  firm: { uid: "seed-firm", email: "firm.overflow@example.test" },
  attorney: { uid: "seed-attorney", email: "attorney.overflow@example.test" },
};

const now = Date.now();
const day = 24 * 60 * 60 * 1000;
const ts = (ms) => Timestamp.fromMillis(ms);

async function upsertUser({ uid, email }) {
  try {
    await auth.deleteUser(uid);
  } catch {
    // not there yet
  }
  await auth.createUser({ uid, email, password: SEED_PASSWORD, emailVerified: true });
}

async function main() {
  await upsertUser(SEED_ACCOUNTS.firm);
  await upsertUser(SEED_ACCOUNTS.attorney);

  const base = {
    hasPaymentMethod: true,
    onboardingComplete: true,
    createdAt: ts(now - 30 * day),
    updatedAt: ts(now),
  };

  await db.doc(`users/${SEED_ACCOUNTS.firm.uid}`).set({
    ...base,
    uid: SEED_ACCOUNTS.firm.uid,
    email: SEED_ACCOUNTS.firm.email,
    role: "firm",
    firstName: "Alexandria",
    lastName: "Montgomery-Vanderbilt",
    firmName: "Montgomery, Vanderbilt, Kensington & Associates Litigation Group LLP",
    phone: "(213) 555-0199",
    website: "https://www.montgomery-vanderbilt-kensington-litigation-group.example",
    stripeCustomerId: "cus_seed",
  });
  await db.doc(`firms_public/${SEED_ACCOUNTS.firm.uid}`).set({
    uid: SEED_ACCOUNTS.firm.uid,
    firmName: "Montgomery, Vanderbilt, Kensington & Associates Litigation Group LLP",
    firstName: "Alexandria",
    lastName: "Montgomery-Vanderbilt",
    city: "Las Vegas",
    updatedAt: ts(now),
  });

  await db.doc(`users/${SEED_ACCOUNTS.attorney.uid}`).set({
    ...base,
    uid: SEED_ACCOUNTS.attorney.uid,
    email: SEED_ACCOUNTS.attorney.email,
    role: "attorney",
    firstName: "Bartholomew",
    lastName: "Featherstonehaugh",
    barNumber: "345678",
    phone: "(415) 555-0123",
    stripeConnectPayoutsEnabled: false,
    emailAlertsEnabled: true,
  });
  await db.doc(`attorneys_public/${SEED_ACCOUNTS.attorney.uid}`).set({
    uid: SEED_ACCOUNTS.attorney.uid,
    firstName: "Bartholomew",
    lastName: "Featherstonehaugh",
    barNumber: "345678",
    counties: ["Clark", "Washoe", "Nye"],
    remoteCounties: ["Clark"],
    practiceAreas: ["civil"],
    courts: [],
    appearanceFee: 150,
    rating: 0,
    ratingCount: 0,
    completedAppearances: 0,
    verified: true,
    verificationStatus: "approved",
    updatedAt: ts(now),
  });

  const request = (id, overrides) => ({
    firmId: SEED_ACCOUNTS.firm.uid,
    firmName: "Montgomery, Vanderbilt, Kensington & Associates Litigation Group LLP",
    status: "open",
    county: "Clark",
    court: "Eighth Judicial District Court – Regional Justice Center",
    address: "200 Lewis Ave., Las Vegas, NV 89155",
    department: "Department S27",
    hearingDate: ts(now + 3 * day),
    hearingType: "Case Management Conference",
    appearanceType: "in_person",
    caseNumber: "23STCV0123456789",
    caseName:
      "Supercalifragilisticexpialidocious Holdings International, Inc. v. Pneumonoultramicroscopicsilicovolcanoconiosis Partners",
    caseType: "civil",
    isRemote: false,
    pricingTier: "recommended",
    minimumBudgetCents: 15000,
    recommendedBudgetCents: 17500,
    betterOfferBudgetCents: 20000,
    attachments: [],
    notes:
      "Please check in with the clerk. Courtroom link: https://courts.example/remote-appearances/department-xxviii/very/long/path?with=query&and=more",
    budgetCents: 17500,
    platformFeeCents: 2500,
    cardProcessingFeeCents: 618,
    totalCents: 20618,
    expiresAt: ts(now + 2 * day),
    createdAt: ts(now - day),
    updatedAt: ts(now),
    ...overrides,
    id,
  });

  const requests = [
    request("seed-open", {}),
    request("seed-remote", {
      isRemote: true,
      appearanceType: "remote",
      court: "Las Vegas Justice Court (Regional Justice Center)",
      hearingDate: ts(now + 5 * day),
      createdAt: ts(now - 2 * day),
    }),
    request("seed-matched", {
      status: "matched",
      attorneyId: SEED_ACCOUNTS.attorney.uid,
      attorneyName: "Bartholomew Featherstonehaugh",
      acceptedAt: ts(now - day / 2),
      hearingDate: ts(now - day),
      createdAt: ts(now - 3 * day),
    }),
    request("seed-completed", {
      status: "completed",
      attorneyId: SEED_ACCOUNTS.attorney.uid,
      attorneyName: "Bartholomew Featherstonehaugh",
      hearingDate: ts(now - 10 * day),
      createdAt: ts(now - 12 * day),
    }),
  ];
  for (const r of requests) {
    const { id, ...data } = r;
    await db.doc(`appearance_requests/${id}`).set(data);
  }

  console.log(`Seeded ${requests.length} requests and 2 accounts in project ${projectId}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
