import type { DirectoryCoverageLevel } from "@/lib/directory";

const STYLES: Record<DirectoryCoverageLevel, string> = {
  department: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  county_instructions: "bg-navy-50 text-navy-800 ring-navy-200",
  hearing_notice: "bg-stone-100 text-stone-800 ring-stone-200",
};

export function CoverageBadge({
  level,
  label,
}: {
  level: DirectoryCoverageLevel;
  label: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${STYLES[level]}`}
    >
      {label}
    </span>
  );
}
