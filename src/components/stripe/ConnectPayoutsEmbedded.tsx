"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ConnectAccountManagement,
  ConnectAccountOnboarding,
  ConnectComponentsProvider,
  ConnectNotificationBanner,
} from "@stripe/react-connect-js";
import {
  loadConnectAndInitialize,
  type StripeConnectInstance,
} from "@stripe/connect-js";
import { useAuth } from "@/contexts/AuthContext";

const CONNECT_APPEARANCE = {
  overlays: "dialog" as const,
  variables: {
    colorPrimary: "#0a1929",
    colorBackground: "#ffffff",
    colorText: "#102a43",
    colorDanger: "#b91c1c",
    colorSecondaryText: "#486581",
    colorBorder: "#d9e2ec",
    borderRadius: "8px",
    fontFamily:
      'var(--font-geist-sans), ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
    headingXlFontWeight: "700",
    buttonBorderRadius: "8px",
    formBorderRadius: "8px",
  },
};

type Mode = "onboarding" | "management";

type ConnectPayoutsEmbeddedProps = {
  mode: Mode;
  onExit: () => void;
  onError?: (message: string) => void;
};

export function ConnectPayoutsEmbedded({
  mode,
  onExit,
  onError,
}: ConnectPayoutsEmbeddedProps) {
  const { getIdToken } = useAuth();
  const [connectInstance, setConnectInstance] =
    useState<StripeConnectInstance | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  const fetchClientSecret = useCallback(async () => {
    const token = await getIdToken();
    if (!token) {
      throw new Error("Please sign in again to continue payouts setup.");
    }
    const res = await fetch("/api/stripe/connect/account-session", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as {
      clientSecret?: string;
      error?: string;
    };
    if (!res.ok || !data.clientSecret) {
      throw new Error(data.error || "Failed to start secure payouts setup.");
    }
    return data.clientSecret;
  }, [getIdToken]);

  useEffect(() => {
    const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!publishableKey) {
      const message = "Stripe publishable key is not configured.";
      setInitError(message);
      onError?.(message);
      return;
    }

    let cancelled = false;
    try {
      const instance = loadConnectAndInitialize({
        publishableKey,
        fetchClientSecret,
        appearance: CONNECT_APPEARANCE,
      });
      if (!cancelled) setConnectInstance(instance);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to load payouts setup form.";
      if (!cancelled) {
        setInitError(message);
        onError?.(message);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [fetchClientSecret, onError]);

  const collectionOptions = useMemo(
    () => ({ fields: "eventually_due" as const }),
    []
  );

  if (initError) {
    return <p className="text-sm text-red-600">{initError}</p>;
  }

  if (!connectInstance) {
    return (
      <p className="text-sm text-navy-600">Loading secure payouts form…</p>
    );
  }

  return (
    <ConnectComponentsProvider connectInstance={connectInstance}>
      <div className="mt-4 space-y-4">
        {mode === "management" && (
          <ConnectNotificationBanner
            collectionOptions={collectionOptions}
            onLoadError={({ error }) => {
              onError?.(error.message || "Failed to load account alerts.");
            }}
          />
        )}
        {mode === "onboarding" ? (
          <ConnectAccountOnboarding
            collectionOptions={collectionOptions}
            onExit={onExit}
            onLoadError={({ error }) => {
              onError?.(
                error.message || "Failed to load payouts onboarding form."
              );
            }}
          />
        ) : (
          <ConnectAccountManagement
            collectionOptions={collectionOptions}
            onLoadError={({ error }) => {
              onError?.(
                error.message || "Failed to load account management form."
              );
            }}
          />
        )}
      </div>
    </ConnectComponentsProvider>
  );
}
