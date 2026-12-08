import Link from "next/link";
import { formatCountyName } from "@/lib/constants";
import { ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/Card";
import {
  getPendingDirectoryCounties,
  getPublicDirectoryCounties,
} from "@/lib/directory";

export function CourtroomDirectoryCoverage() {
  const published = getPublicDirectoryCounties();
  const pending = getPendingDirectoryCounties();

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-navy-900">Courtroom directory</h2>
          <p className="mt-1 text-sm text-navy-600">
            {published.length} counties published with remote links ·{" "}
            {pending.length} still need a dedicated link
          </p>
        </div>
        <Link
          href="/courtroom-directory"
          className="text-sm font-medium text-navy-800 underline-offset-2 hover:underline"
        >
          Open public directory
        </Link>
      </div>

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-amber-800">
          Needs remote appearance links
        </h3>
        <p className="mt-1 text-sm text-navy-600">
          These counties are hidden from the public directory until we have a
          dedicated remote-appearance or check-in page (not just the court
          homepage).
        </p>
        <ul className="mt-3 divide-y divide-navy-100 rounded-lg border border-navy-100">
          {pending.map((county) => (
            <li
              key={county.slug}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
            >
              <span className="text-sm font-medium text-navy-900">
                {formatCountyName(county.name)}
              </span>
              <a
                href={county.officialCourtUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-navy-700 underline-offset-2 hover:underline"
              >
                Court site
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
