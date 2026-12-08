"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ensureGtag, trackGaPageView } from "@/lib/analytics";

/**
 * Send a page_view on every App Router navigation with full page_location.
 * Retries briefly until gtag is available so the first landing hit is not dropped.
 */
export function GaPageViews({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!gaId) return;

    const query = searchParams?.toString();
    const pagePath = query ? `${pathname}?${query}` : pathname || "/";
    const pageLocation =
      typeof window !== "undefined"
        ? `${window.location.origin}${pagePath}`
        : pagePath;

    let cancelled = false;
    let attempts = 0;

    const send = () => {
      if (cancelled) return;
      ensureGtag();
      if (typeof window.gtag !== "function" && attempts < 20) {
        attempts += 1;
        window.setTimeout(send, 100);
        return;
      }
      trackGaPageView({
        pagePath,
        pageLocation,
        pageTitle: document.title,
      });
    };

    send();
    return () => {
      cancelled = true;
    };
  }, [gaId, pathname, searchParams]);

  return null;
}
