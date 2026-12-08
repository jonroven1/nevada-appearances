"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { captureAnalyticsEvent } from "@/lib/analytics";
import { SharePageButton } from "@/components/referrals/SharePageButton";

const primaryClass =
  "inline-flex w-full items-center justify-center rounded-lg bg-navy-700 px-6 py-3 text-base font-medium text-white shadow-sm transition-colors hover:bg-navy-800 sm:w-auto";
const outlineClass =
  "inline-flex w-full items-center justify-center rounded-lg border border-navy-200 px-6 py-3 text-base font-medium text-navy-800 transition-colors hover:bg-navy-50 sm:w-auto";

export function DepartmentActions({
  joinUrl,
  joinLabel,
  coverageHref,
  analytics,
}: {
  joinUrl: string;
  joinLabel: string;
  coverageHref: string;
  analytics: {
    county: string;
    courthouse: string;
    department: string;
  };
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <a
        href={joinUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={primaryClass}
        onClick={() =>
          captureAnalyticsEvent("directory_join_click", {
            county: analytics.county,
            courthouse: analytics.courthouse,
            department: analytics.department,
            destination: joinUrl,
          })
        }
      >
        {joinLabel}
        <ExternalLink className="ml-2 h-4 w-4" aria-hidden />
      </a>
      <Link
        href={coverageHref}
        className={outlineClass}
        onClick={() =>
          captureAnalyticsEvent("directory_coverage_click", {
            county: analytics.county,
            courthouse: analytics.courthouse,
            department: analytics.department,
          })
        }
      >
        Need an attorney to cover this hearing?
      </Link>
      <SharePageButton placement="directory_department" />
    </div>
  );
}
