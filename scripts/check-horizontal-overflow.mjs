#!/usr/bin/env node
/**
 * Fails if any signed-in page is wider than a phone screen, on the website and
 * in simulated iOS app mode (<html class="native-app">), or has a text field
 * under 16px (iOS zooms in on focus, and a zoomed page pans sideways).
 *
 * The html/body `overflow-x: clip` safety net is switched off while measuring,
 * so this catches the real overflow (which WKWebView still lets you pan to by
 * lowering its minimum zoom), not just the clipped result.
 *
 * Needs the Firebase emulators seeded by scripts/seed-overflow-emulator.mjs and
 * the dev server started with NEXT_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1:
 *
 *   node scripts/check-horizontal-overflow.mjs [--browser webkit] [--screenshots DIR]
 *
 * BASE_URL defaults to http://localhost:3001.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, webkit } from "playwright";

const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3001";
const PASSWORD = "overflow-check-1";
const browserName = argValue("--browser") ?? "chromium";
const screenshotDir = argValue("--screenshots");
const viewports = [
  { width: 375, height: 812 },
  { width: 390, height: 844 },
];
const modes = ["web", "app"];
const roles = {
  firm: {
    email: "firm.overflow@example.test",
    pages: [
      "/dashboard",
      "/account",
      "/account/requests",
      "/account/transactions",
      "/requests/new",
      "/requests/seed-open",
      "/profile",
    ],
  },
  attorney: {
    email: "attorney.overflow@example.test",
    pages: [
      "/dashboard",
      "/dashboard?tab=upcoming",
      "/dashboard?tab=completed",
      "/earnings",
      "/profile",
      "/requests/seed-open",
    ],
  },
};

const SAFETY_NET_OFF = `html, body { overflow-x: visible !important; }`;

async function signIn(page, email) {
  await page.goto(`${BASE_URL}/login`);
  // Hydration resets inputs filled too early; refill until the value sticks.
  for (let attempt = 0; attempt < 10; attempt++) {
    await page.waitForTimeout(500);
    await page.fill("#email", email);
    await page.fill("#password", PASSWORD);
    await page.waitForTimeout(300);
    if ((await page.inputValue("#email")) === email) break;
  }
  await page.click('form button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

async function settle(page) {
  await page
    .waitForFunction(
      () => !/^(Loading|Redirecting)/m.test(document.body.innerText),
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  // Firestore keeps a channel open, so "networkidle" never settles.
  await page.waitForTimeout(1000);
}

/** Root overflow plus the outermost elements that stick out past the screen. */
function measure() {
  const root = document.documentElement;
  const vw = root.clientWidth;
  const clipsX = (el) => getComputedStyle(el).overflowX !== "visible";
  const sticksOut = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    if (r.right <= vw + 0.5 && r.left >= -0.5) return false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (clipsX(a)) return false;
    }
    return true;
  };
  const describe = (el) => {
    const r = el.getBoundingClientRect();
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 6).join(".") : "";
    const text = (el.innerText || el.value || "").trim().replace(/\s+/g, " ").slice(0, 50);
    return `<${el.tagName.toLowerCase()}${cls ? "." + cls : ""}> left=${Math.round(r.left)} right=${Math.round(r.right)} "${text}"`;
  };
  const offenders = [];
  for (const el of document.body.querySelectorAll("*")) {
    if (sticksOut(el) && !(el.parentElement && sticksOut(el.parentElement))) {
      offenders.push(describe(el));
    }
  }
  const smallFields = [];
  const fields = document.querySelectorAll(
    'input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="hidden"]), select, textarea'
  );
  for (const el of fields) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 16) smallFields.push(`${describe(el)} font-size=${size}px`);
  }
  return {
    scrollWidth: root.scrollWidth,
    clientWidth: vw,
    native: root.classList.contains("native-app"),
    offenders: offenders.slice(0, 10),
    smallFields: smallFields.slice(0, 5),
  };
}

async function main() {
  const browserType = browserName === "webkit" ? webkit : chromium;
  const browser = await browserType.launch();
  if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
  const failures = [];
  let checked = 0;

  for (const [role, { email, pages }] of Object.entries(roles)) {
    for (const viewport of viewports) {
      for (const mode of modes) {
        const context = await browser.newContext({
          viewport,
          deviceScaleFactor: 2,
          isMobile: browserName === "chromium",
          hasTouch: true,
        });
        if (mode === "app") {
          // Init scripts run before the parser creates <html>, so wait for it.
          await context.addInitScript(() => {
            const mark = () => document.documentElement?.classList.add("native-app");
            mark();
            new MutationObserver(mark).observe(document, { childList: true, subtree: true });
          });
        }
        const page = await context.newPage();
        await signIn(page, email);

        for (const pathname of pages) {
          await page.goto(`${BASE_URL}${pathname}`);
          await settle(page);
          const label = `${role} ${mode} ${viewport.width}x${viewport.height} ${pathname}`;
          if (screenshotDir) {
            const file = `${role}-${mode}-${viewport.width}-${pathname.replace(/[/?=]+/g, "_").replace(/^_/, "")}.png`;
            await page.screenshot({ path: path.join(screenshotDir, file), fullPage: true });
          }
          const style = await page.addStyleTag({ content: SAFETY_NET_OFF });
          const result = await page.evaluate(measure);
          await style.evaluate((node) => node.remove());
          checked++;

          if (mode === "app" && !result.native) {
            failures.push(`${label}: html.native-app was not applied`);
          }
          if (result.smallFields.length > 0) {
            failures.push(
              `${label}: text fields under 16px make iOS zoom in on focus\n    ` +
                result.smallFields.join("\n    ")
            );
          }
          const tooWide = result.scrollWidth > result.clientWidth;
          if (tooWide) {
            failures.push(
              `${label}: scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}\n    ` +
                result.offenders.join("\n    ")
            );
          }
          const ok = !tooWide && result.smallFields.length === 0 && (mode === "web" || result.native);
          console.log(
            `${ok ? "ok  " : "FAIL"} ${label} (width ${result.scrollWidth}/${result.clientWidth}, small fields ${result.smallFields.length})`
          );
        }
        await context.close();
      }
    }
  }

  await browser.close();
  if (failures.length > 0) {
    console.error(`\n${failures.length} of ${checked} page checks overflow horizontally:\n`);
    for (const f of failures) console.error(`- ${f}`);
    process.exit(1);
  }
  console.log(`\nAll ${checked} page checks fit the viewport (${browserName}).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
