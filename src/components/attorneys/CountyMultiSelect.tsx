"use client";

import { NV_COUNTIES } from "@/lib/constants";
import { Label } from "@/components/ui/Label";

interface CountyMultiSelectProps {
  selected: string[];
  onChange: (counties: string[]) => void;
  label: string;
  description?: string;
  error?: string | null;
}

export function CountyMultiSelect({
  selected,
  onChange,
  label,
  description,
  error,
}: CountyMultiSelectProps) {
  const allSelected = selected.length === NV_COUNTIES.length;

  const toggle = (county: string) => {
    if (selected.includes(county)) {
      onChange(selected.filter((c) => c !== county));
      return;
    }
    onChange([...selected, county]);
  };

  const selectAll = () => {
    onChange([...NV_COUNTIES]);
  };

  const clearAll = () => {
    onChange([]);
  };

  return (
    <div>
      <Label>{label}</Label>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-navy-500">
          {description ?? "Select any counties you want notifications for."}
          {selected.length > 0 ? ` ${selected.length} selected.` : ""}
        </p>
        <button
          type="button"
          onClick={allSelected ? clearAll : selectAll}
          className="min-h-11 px-2 text-sm font-medium text-navy-700 underline-offset-2 hover:underline"
        >
          {allSelected ? "Clear all" : "Select all"}
        </button>
      </div>
      <div className="max-h-56 overflow-y-auto rounded-lg border border-navy-200 p-3">
        <div className="grid gap-1 sm:grid-cols-2">
          {NV_COUNTIES.map((county) => {
            const checked = selected.includes(county);
            return (
              <label
                key={county}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded px-2 py-2 text-sm text-navy-800 hover:bg-navy-50"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(county)}
                  className="h-5 w-5 shrink-0 rounded border-navy-300 text-navy-800 focus:ring-navy-500"
                />
                {county}
              </label>
            );
          })}
        </div>
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
