import type { CapacitorConfig } from "@capacitor/cli";

/**
 * iOS shell for Nevada Appearances.
 *
 * The native app loads the live site (no static export) and opens on login.
 * Native value: push notifications + native Google Sign-In (passkeys do not
 * work inside WKWebView; see AuthContext + @capacitor-firebase/authentication).
 */
const config: CapacitorConfig = {
  appId: "com.nevadaappearances.app",
  appName: "Nevada Appearances",
  // Capacitor requires a local web dir; it only holds an offline fallback page.
  webDir: "mobile/www",
  server: {
    // Start on login — /dashboard requires auth and strands signed-out users
    // on a loading spinner until RequireAuth redirects.
    url: "https://nevadaappearances.com/login",
    cleartext: false,
    // Hosts that must stay inside the WKWebView for Stripe/etc. Google auth
    // on iOS uses the native SDK (not in-WebView OAuth), so passkeys work.
    allowNavigation: [
      "nevadaappearances.com",
      "*.nevadaappearances.com",
      "*.firebaseapp.com",
      "*.web.app",
      "connect.stripe.com",
      "*.stripe.com",
    ],
  },
  ios: {
    // Edge to edge: the site (viewport-fit=cover) pads the header and tab bar
    // by env(safe-area-inset-*). "automatic" also inset the scroll view
    // natively, so whenever the page came back to the top that band showed
    // above the env() padding and the header looked twice as tall.
    contentInset: "never",
    // Capacitor otherwise uses systemBackground (black in dark mode) behind
    // the page; the site is light-only (Info.plist UIUserInterfaceStyle).
    backgroundColor: "#ffffff",
    scheme: "Nevada Appearances",
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    FirebaseMessaging: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    FirebaseAuthentication: {
      // Native Google UI only; JS Firebase Auth is the source of truth for the
      // loaded website (signInWithCredential after native returns an idToken).
      skipNativeAuth: true,
      providers: ["google.com"],
    },
  },
  experimental: {
    ios: {
      spm: {
        // Required for packageTraits (Google Sign-In SDK).
        swiftToolsVersion: "6.1",
        packageOptions: {
          "@capacitor-firebase/messaging": { symlink: true },
          "@capacitor-firebase/authentication": { symlink: true },
        },
        // Link Google Sign-In SDK; omit Facebook.
        packageTraits: {
          "@capacitor-firebase/authentication": ["Google"],
        },
      },
    },
  },
};

export default config;
