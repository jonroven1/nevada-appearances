"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { captureAnalyticsEvent } from "@/lib/analytics";
import { buildReferralUrl } from "@/lib/referral";

/**
 * "Share this page" for public directory pages. Signed-in users share a link
 * credited to them (`?ref=`); visitors share the plain page URL.
 */
export function SharePageButton({
  placement,
  className,
}: {
  placement: string;
  className?: string;
}) {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const here = new URL(window.location.href);
    const url = user
      ? buildReferralUrl(user.uid, here.pathname + here.search, here.origin)
      : `${here.origin}${here.pathname}`;
    const canNativeShare = typeof navigator.share === "function";

    captureAnalyticsEvent("referral_link_shared", {
      method: canNativeShare ? "native_share" : "copy",
      placement,
      path: here.pathname,
      has_referrer: Boolean(user),
    });

    try {
      if (canNativeShare) {
        await navigator.share({ title: document.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // User cancelled the share sheet, or clipboard is blocked.
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      className={
        className ??
        "inline-flex w-full items-center justify-center rounded-lg border border-navy-200 px-6 py-3 text-base font-medium text-navy-800 transition-colors hover:bg-navy-50 sm:w-auto"
      }
    >
      {copied ? (
        <Check className="mr-2 h-4 w-4" aria-hidden />
      ) : (
        <Share2 className="mr-2 h-4 w-4" aria-hidden />
      )}
      {copied ? "Link copied" : "Share this page"}
    </button>
  );
}
