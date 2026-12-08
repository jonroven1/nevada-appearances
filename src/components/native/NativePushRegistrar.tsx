"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Runs only inside the iOS app (Capacitor shell). For signed-in attorneys it
 * asks for notification permission, registers the device's FCM token with
 * /api/account/push-token, and opens the job when a notification is tapped.
 * On the website this renders nothing and loads nothing.
 */
export function NativePushRegistrar() {
  const { user, profile, getIdToken } = useAuth();
  const router = useRouter();
  const wasSignedIn = useRef(false);

  const isAttorney = profile?.role === "attorney";
  const uid = user?.uid ?? null;

  // Tap on a notification -> open the job inside the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let remove: (() => void) | undefined;
    let cancelled = false;

    void import("@capacitor-firebase/messaging").then(({ FirebaseMessaging }) =>
      FirebaseMessaging.addListener("notificationActionPerformed", (event) => {
        const data = (event.notification?.data ?? {}) as Record<string, unknown>;
        const path = typeof data.path === "string" ? data.path : null;
        if (path && path.startsWith("/")) router.push(path);
      }).then((handle) => {
        if (cancelled) void handle.remove();
        else remove = () => void handle.remove();
      })
    );

    return () => {
      cancelled = true;
      remove?.();
    };
  }, [router]);

  // Register / refresh this device's token for signed-in attorneys.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    if (!uid) {
      // Signed out: invalidate the token so the server prunes it.
      if (wasSignedIn.current) {
        wasSignedIn.current = false;
        void import("@capacitor-firebase/messaging").then(({ FirebaseMessaging }) =>
          FirebaseMessaging.deleteToken().catch(() => undefined)
        );
      }
      return;
    }
    wasSignedIn.current = true;
    if (!isAttorney) return;

    let cancelled = false;
    let removeListener: (() => void) | undefined;

    const upload = async (token: string) => {
      const idToken = await getIdToken();
      if (!idToken || cancelled) return;
      await fetch("/api/account/push-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ token, platform: Capacitor.getPlatform() }),
      }).catch(() => undefined);
    };

    void (async () => {
      try {
        const { FirebaseMessaging } = await import("@capacitor-firebase/messaging");
        let perm = await FirebaseMessaging.checkPermissions();
        if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") {
          perm = await FirebaseMessaging.requestPermissions();
        }
        if (perm.receive !== "granted" || cancelled) return;

        const handle = await FirebaseMessaging.addListener("tokenReceived", (e) => {
          void upload(e.token);
        });
        if (cancelled) {
          void handle.remove();
          return;
        }
        removeListener = () => void handle.remove();

        const { token } = await FirebaseMessaging.getToken();
        if (token) await upload(token);
      } catch (error) {
        console.warn("[push] registration failed", error);
      }
    })();

    return () => {
      cancelled = true;
      removeListener?.();
    };
  }, [uid, isAttorney, getIdToken]);

  return null;
}
