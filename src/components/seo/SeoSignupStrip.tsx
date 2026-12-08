import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { OpenRequestsBoard } from "@/components/seo/OpenRequestsBoard";
import type { PublicOpenRequest } from "@/lib/seo/public-open-requests";
import { APP_GUARANTEE } from "@/lib/constants";

/**
 * Sign-up CTA + optional live open requests for SEO county/hearing pages.
 * Role is picked by the page (firm hire pages vs attorney recruiting pages).
 */
export function SeoSignupStrip({
  role,
  title,
  description,
  requests,
  requestsTitle,
}: {
  role: "firm" | "attorney";
  title: string;
  description: string;
  requests?: PublicOpenRequest[];
  requestsTitle?: string;
}) {
  const signupHref = `/signup?role=${role}`;
  const primaryLabel =
    role === "firm" ? "Request coverage" : "Join as an appearance attorney";
  const secondary =
    role === "firm"
      ? {
          href: "/signup?role=attorney",
          label: "Attorneys: find paid assignments",
        }
      : {
          href: "/signup?role=firm",
          label: "Firms: request coverage",
        };

  return (
    <section className="border-t border-navy-100 bg-navy-50/50">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-12">
        <div className="rounded-lg border border-navy-100 bg-white p-6 sm:p-8">
          <h2 className="text-2xl font-bold tracking-tight text-navy-900">
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-navy-600">{description}</p>
          {role === "firm" ? (
            <p className="mt-2 text-sm font-semibold text-gold-600">
              {APP_GUARANTEE}
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={signupHref}>
              <Button size="lg">{primaryLabel}</Button>
            </Link>
            <Link href={secondary.href}>
              <Button variant="outline" size="lg">
                {secondary.label}
              </Button>
            </Link>
          </div>
        </div>

        {requests ? (
          <div>
            <h3 className="text-lg font-semibold text-navy-900">
              {requestsTitle ?? "Open requests right now"}
            </h3>
            <div className="mt-4">
              <OpenRequestsBoard requests={requests} />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
