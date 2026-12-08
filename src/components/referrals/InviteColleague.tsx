"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageSquare } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import { captureAnalyticsEvent } from "@/lib/analytics";
import { buildReferralUrl } from "@/lib/referral";
import { SITE_URL } from "@/lib/seo/site";

type ShareMethod = "copy" | "email" | "sms";

/** Phones: fill the row and wrap as whole buttons; sm+: natural width. */
const SHARE_BUTTON_LAYOUT =
  "flex-auto justify-center whitespace-nowrap px-3 sm:flex-none sm:px-4";

/** "Invite a colleague" card with a personal referral link. Tracking only. */
export function InviteColleague({ placement }: { placement: string }) {
  const { user, profile } = useAuth();
  const [copied, setCopied] = useState(false);
  if (!user || !profile) return null;

  const role = profile.role === "attorney" ? "attorney" : "firm";
  const link = buildReferralUrl(user.uid, `/signup?role=${role}`, SITE_URL);
  const audience = role === "attorney" ? "attorneys" : "firms and attorneys";
  const message =
    role === "attorney"
      ? `I pick up appearance work through Nevada Appearances. Sign up here: ${link}`
      : `I use Nevada Appearances to book appearance attorneys on short notice. Sign up here: ${link}`;

  const track = (method: ShareMethod) =>
    captureAnalyticsEvent("referral_link_shared", { method, placement, role });

  const copy = async () => {
    track("copy");
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy your invite link:", link);
    }
  };

  return (
    <Card className="min-w-0">
      <p className="font-semibold text-navy-900">Invite a colleague</p>
      <p className="mt-1 text-sm text-navy-600">
        Know other {audience} who could use this? Share your link.
      </p>
      <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
        <input
          readOnly
          value={link}
          size={1}
          aria-label="Your invite link"
          onFocus={(e) => e.currentTarget.select()}
          className="block w-full min-w-0 max-w-full truncate rounded-lg border border-navy-200 bg-navy-50 px-3 py-2 text-sm text-navy-700 sm:flex-1"
        />
        <div className="flex min-w-0 flex-wrap gap-2 sm:flex-nowrap">
          <Button variant="outline" onClick={copy} className={SHARE_BUTTON_LAYOUT}>
            {copied ? (
              <Check className="mr-1.5 h-4 w-4" aria-hidden />
            ) : (
              <Copy className="mr-1.5 h-4 w-4" aria-hidden />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>
          <a
            href={`mailto:?subject=${encodeURIComponent("Nevada Appearances")}&body=${encodeURIComponent(message)}`}
            onClick={() => track("email")}
            className={`inline-flex items-center rounded-lg border border-navy-200 py-2 text-sm font-medium text-navy-800 hover:bg-navy-50 ${SHARE_BUTTON_LAYOUT}`}
          >
            <Mail className="mr-1.5 h-4 w-4" aria-hidden />
            Email
          </a>
          <a
            href={`sms:?&body=${encodeURIComponent(message)}`}
            onClick={() => track("sms")}
            className={`inline-flex items-center rounded-lg border border-navy-200 py-2 text-sm font-medium text-navy-800 hover:bg-navy-50 ${SHARE_BUTTON_LAYOUT}`}
          >
            <MessageSquare className="mr-1.5 h-4 w-4" aria-hidden />
            Text
          </a>
        </div>
      </div>
    </Card>
  );
}
