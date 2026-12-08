import { cn } from "@/lib/utils";
import type { RequestStatus } from "@/lib/types";

const statusStyles: Record<RequestStatus, string> = {
  open: "bg-blue-50 text-blue-700",
  processing: "bg-amber-50 text-amber-700",
  matched: "bg-green-50 text-green-700",
  completed: "bg-navy-50 text-navy-700",
  expired: "bg-gray-100 text-gray-600",
  cancelled: "bg-red-50 text-red-700",
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize",
        statusStyles[status]
      )}
    >
      {status}
    </span>
  );
}
