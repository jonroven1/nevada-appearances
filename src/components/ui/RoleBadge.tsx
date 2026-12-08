import { ROLE_COPY } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";

const roleStyles: Record<UserRole, string> = {
  firm: "bg-navy-50 text-navy-800 ring-1 ring-navy-200",
  attorney: "bg-amber-50 text-amber-900 ring-1 ring-gold-500",
};

export function RoleBadge({
  role,
  className,
}: {
  role: UserRole;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold",
        roleStyles[role],
        className
      )}
    >
      {ROLE_COPY[role].badge}
    </span>
  );
}
