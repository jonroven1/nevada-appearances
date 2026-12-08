"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { StripePaymentElementOptions } from "@stripe/stripe-js";
import { getStripePromise } from "@/lib/stripe/client";
import { FIRM_PAYMENT_METHOD_ORDER } from "@/lib/stripe/payment-methods";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import { captureAnalyticsEvent } from "@/lib/analytics";

export type PaymentMethodSetupHandle = {
  /** Confirm the SetupIntent. Resolves when the card is saved server-side. */
  confirm: () => Promise<void>;
  ready: boolean;
};

interface PaymentMethodSetupProps {
  onComplete: () => void;
  billingZip?: string;
  /** Load the SetupIntent as soon as the component mounts. */
  autoLoad?: boolean;
  /**
   * Inline in a parent form: hide the Save button and expose confirm() via ref.
   * Standalone (profile) keeps its own submit button.
   */
  embedded?: boolean;
  returnPath?: string;
}

async function markPaymentMethodReady(
  token: string,
  setupIntentId: string
): Promise<void> {
  const res = await fetch("/api/stripe/payment-method/ready", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ setupIntentId }),
  });
  const data = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to save payment method.");
  }
}

function PaymentForm({
  onComplete,
  paymentElementOptions,
  embedded,
  returnPath,
  getIdToken,
  onReadyChange,
  onConfirmReady,
}: {
  onComplete: () => void;
  paymentElementOptions?: StripePaymentElementOptions;
  embedded?: boolean;
  returnPath: string;
  getIdToken: () => Promise<string | null>;
  onReadyChange: (ready: boolean) => void;
  onConfirmReady: (fn: (() => Promise<void>) | null) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedTracked = useRef(false);

  // The form can autoload with the page, so "started" means the user touched it.
  const trackStarted = useCallback(() => {
    if (startedTracked.current) return;
    startedTracked.current = true;
    captureAnalyticsEvent("payment_method_started", {
      source: embedded ? "request_form" : "profile",
    });
  }, [embedded]);

  useEffect(() => {
    onReadyChange(Boolean(stripe && elements));
  }, [stripe, elements, onReadyChange]);

  const confirm = useCallback(async () => {
    if (!stripe || !elements) {
      throw new Error("Payment form is still loading. Please try again.");
    }

    setLoading(true);
    setError(null);

    try {
      const { error: submitError, setupIntent } = await stripe.confirmSetup({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}${returnPath}`,
        },
        redirect: "if_required",
      });

      if (submitError) {
        throw new Error(submitError.message ?? "Payment setup failed.");
      }

      if (!setupIntent?.id || setupIntent.status !== "succeeded") {
        throw new Error("Card was not saved. Please try again.");
      }

      const token = await getIdToken();
      if (!token) {
        throw new Error("Session expired. Please sign in again.");
      }

      await markPaymentMethodReady(token, setupIntent.id);
      captureAnalyticsEvent("payment_method_saved", {
        source: embedded ? "request_form" : "profile",
        setup_intent_id: setupIntent.id,
        $insert_id: `payment_method_saved:${setupIntent.id}`,
      });
      onComplete();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Payment setup failed.";
      setError(message);
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setLoading(false);
    }
  }, [stripe, elements, returnPath, getIdToken, embedded, onComplete]);

  useEffect(() => {
    onConfirmReady(confirm);
    return () => onConfirmReady(null);
  }, [confirm, onConfirmReady]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await confirm();
    } catch {
      // Error already surfaced in UI.
    }
  };

  if (embedded) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-navy-600">
          Apple Pay or card. You&apos;re charged only when an attorney accepts —
          never for posting alone.
        </p>
        <PaymentElement
          options={paymentElementOptions}
          onFocus={trackStarted}
          onChange={(e) => {
            if (!e.empty) trackStarted();
          }}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {loading && (
          <p className="text-sm text-navy-600">Saving payment method…</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-navy-600">
        Apple Pay or card. Matched jobs include a flat matched booking fee plus
        a pass-through of Stripe&apos;s card fee (about 2.9% + $0.30).
      </p>
      <p className="rounded-lg bg-navy-50 px-3 py-2 text-xs text-navy-600">
        <span className="font-medium text-navy-800">Test mode:</span> Card{" "}
        <span className="font-mono">4242 4242 4242 4242</span> · Expiration any
        future date · CVC any 3 digits · ZIP any 5 digits (e.g. 90210)
      </p>
      <PaymentElement
        options={paymentElementOptions}
        onFocus={trackStarted}
        onChange={(e) => {
          if (!e.empty) trackStarted();
        }}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={!stripe || loading}>
        {loading ? "Saving..." : "Save payment method"}
      </Button>
    </form>
  );
}

export const PaymentMethodSetup = forwardRef<
  PaymentMethodSetupHandle,
  PaymentMethodSetupProps
>(function PaymentMethodSetup(
  {
    onComplete,
    billingZip,
    autoLoad = false,
    embedded = false,
    returnPath = "/profile?payment=success",
  },
  ref
) {
  const { getIdToken } = useAuth();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingIntent, setLoadingIntent] = useState(false);
  const [formReady, setFormReady] = useState(false);
  const [confirmFn, setConfirmFn] = useState<(() => Promise<void>) | null>(
    null
  );

  const paymentElementOptions: StripePaymentElementOptions = {
    paymentMethodOrder: [...FIRM_PAYMENT_METHOD_ORDER],
    wallets: {
      applePay: "auto",
      googlePay: "never",
      link: "never",
    },
    ...(billingZip
      ? {
          defaultValues: {
            billingDetails: {
              address: {
                postal_code: billingZip,
              },
            },
          },
        }
      : {}),
  };

  const loadSetupIntent = useCallback(async () => {
    setLoadingIntent(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError("Session expired. Please sign in again.");
        return;
      }

      const res = await fetch("/api/stripe/setup-intent", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = (await res.json()) as {
        clientSecret?: string;
        error?: string;
      };
      if (!res.ok || !data.clientSecret) {
        setError(data.error ?? "Failed to initialize payment setup.");
        return;
      }

      setClientSecret(data.clientSecret);
    } catch {
      setError("Failed to initialize payment setup.");
    } finally {
      setLoadingIntent(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (autoLoad || embedded) {
      void loadSetupIntent();
    }
  }, [autoLoad, embedded, loadSetupIntent]);

  useImperativeHandle(
    ref,
    () => ({
      ready: Boolean(clientSecret && formReady && confirmFn),
      confirm: async () => {
        if (!confirmFn) {
          throw new Error("Payment form is still loading. Please try again.");
        }
        await confirmFn();
      },
    }),
    [clientSecret, formReady, confirmFn]
  );

  if (!clientSecret) {
    if (embedded || autoLoad) {
      return (
        <div className="space-y-2">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <p className="text-sm text-navy-600">
            {loadingIntent
              ? "Loading secure card form…"
              : "Preparing card form…"}
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button onClick={loadSetupIntent} disabled={loadingIntent}>
          {loadingIntent ? "Loading..." : "Add payment method"}
        </Button>
      </div>
    );
  }

  return (
    <Elements stripe={getStripePromise()} options={{ clientSecret }}>
      <PaymentForm
        onComplete={onComplete}
        paymentElementOptions={paymentElementOptions}
        embedded={embedded}
        returnPath={returnPath}
        getIdToken={getIdToken}
        onReadyChange={setFormReady}
        onConfirmReady={(fn) => setConfirmFn(() => fn)}
      />
    </Elements>
  );
});
