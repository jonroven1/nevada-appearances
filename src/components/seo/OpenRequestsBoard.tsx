import Link from "next/link";
import type { PublicOpenRequest } from "@/lib/seo/public-open-requests";

export function OpenRequestsBoard({
  requests,
}: {
  requests: PublicOpenRequest[];
}) {
  if (requests.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-navy-200 bg-navy-50/40 px-5 py-8 text-navy-600">
        <p className="font-medium text-navy-900">No open requests listed right now</p>
        <p className="mt-2 max-w-2xl text-sm">
          Firms post throughout the week. Join free to get county alerts the
          moment a matching appearance goes live — and keep 100% of the posted
          fee when you accept.
        </p>
        <p className="mt-4">
          <Link
            href="/signup?role=attorney"
            className="font-medium text-navy-800 underline-offset-2 hover:underline"
          >
            Create a free attorney account →
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-navy-100 bg-white">
      <ul className="divide-y divide-navy-100">
        {requests.map((request) => (
          <li
            key={request.id}
            className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          >
            <div className="min-w-0">
              <p className="font-semibold text-navy-900">{request.court}</p>
              <p className="mt-1 text-sm text-navy-600">
                {request.county} County
                {" · "}
                {request.isRemote ? "Remote" : "In person"}
                {" · "}
                {request.hearingType}
              </p>
              <p className="mt-1 text-sm text-navy-500">{request.hearingDateLabel}</p>
            </div>
            <div className="flex shrink-0 items-center gap-4">
              <div className="text-right">
                <p className="text-sm text-navy-500">Posted fee</p>
                <p className="text-lg font-semibold text-gold-600">
                  {request.feeLabel}
                </p>
              </div>
              <Link
                href="/signup?role=attorney"
                className="rounded-md bg-navy-900 px-3 py-2 text-sm font-medium text-white hover:bg-navy-800"
              >
                Accept
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <p className="border-t border-navy-100 bg-navy-50/50 px-4 py-3 text-sm text-navy-500">
        Case and firm names are hidden until you join. You keep 100% of the
        posted fee — firms pay the booking fee.
      </p>
    </div>
  );
}
