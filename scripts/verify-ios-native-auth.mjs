#!/usr/bin/env node
// Fails the iOS build when native sign-in would break at runtime with
// "FirebaseAuthentication plugin is not implemented on ios".
//
//   node scripts/verify-ios-native-auth.mjs            # after `npx cap sync ios`
//   node scripts/verify-ios-native-auth.mjs --app PATH # also check an archived App.app

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  checkAppBinary,
  checkCapacitorConfig,
  checkGoogleSignInPlists,
  checkPackageSwift,
} from "./ios-native-auth-checks.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const iosApp = path.join(root, "ios/App/App");
const appArgIndex = process.argv.indexOf("--app");
const appPath = appArgIndex > -1 ? process.argv[appArgIndex + 1] : null;

const errors = [];

function read(file, label) {
  if (!existsSync(file)) {
    errors.push(`${label} not found at ${file}.`);
    return null;
  }
  return readFileSync(file, "utf8");
}

const capConfig = read(path.join(iosApp, "capacitor.config.json"), "capacitor.config.json");
if (capConfig) errors.push(...checkCapacitorConfig(capConfig));

const packageSwift = read(path.join(root, "ios/App/CapApp-SPM/Package.swift"), "Package.swift");
if (packageSwift) errors.push(...checkPackageSwift(packageSwift));

const serviceInfo = read(path.join(iosApp, "GoogleService-Info.plist"), "GoogleService-Info.plist");
const infoPlist = read(path.join(iosApp, "Info.plist"), "Info.plist");
if (serviceInfo && infoPlist) errors.push(...checkGoogleSignInPlists(serviceInfo, infoPlist));

if (appPath) {
  const bundledConfig = read(path.join(appPath, "capacitor.config.json"), "Bundled capacitor.config.json");
  if (bundledConfig) errors.push(...checkCapacitorConfig(bundledConfig));
  read(path.join(appPath, "GoogleService-Info.plist"), "Bundled GoogleService-Info.plist");
  const binaryPath = path.join(appPath, "App");
  if (existsSync(binaryPath)) {
    errors.push(...checkAppBinary(readFileSync(binaryPath)));
  } else {
    errors.push(`App binary not found at ${binaryPath}.`);
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(`✖ ${error}`);
  process.exit(1);
}
console.log(`✔ iOS native auth wiring verified${appPath ? " (including archived app)" : ""}.`);
