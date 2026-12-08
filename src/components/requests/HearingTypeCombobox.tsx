"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import {
  getHearingTypeGroupsForAppearance,
  type SelectableHearingType,
} from "@/lib/constants";
import type { AppearanceType } from "@/lib/types";

interface HearingTypeComboboxProps {
  id?: string;
  appearanceType: AppearanceType;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function HearingTypeCombobox({
  id,
  appearanceType,
  value,
  onChange,
  disabled,
}: HearingTypeComboboxProps) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [highlightIndex, setHighlightIndex] = useState(0);

  const groups = useMemo(
    () => getHearingTypeGroupsForAppearance(appearanceType),
    [appearanceType]
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q === value.toLowerCase()) return groups;

    return groups
      .map((group) => ({
        ...group,
        types: group.types.filter((type) => type.toLowerCase().includes(q)),
      }))
      .filter((group) => group.types.length > 0);
  }, [groups, query, value]);

  const flatOptions = useMemo(
    () => filteredGroups.flatMap((group) => [...group.types]),
    [filteredGroups]
  );

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, appearanceType]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery(value);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open, value]);

  const selectType = (type: SelectableHearingType | string) => {
    onChange(type);
    setQuery(type);
    setOpen(false);
    inputRef.current?.blur();
  };

  const openList = () => {
    if (disabled) return;
    setOpen(true);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightIndex((i) =>
        flatOptions.length === 0 ? 0 : Math.min(i + 1, flatOptions.length - 1)
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightIndex((i) => Math.max(i - 1, 0));
      return;
    }

    if (event.key === "Enter") {
      if (open && flatOptions[highlightIndex]) {
        event.preventDefault();
        selectType(flatOptions[highlightIndex]);
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setQuery(value);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <Input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          placeholder="Type to search or pick from the list"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={openList}
          onClick={openList}
          onKeyDown={onKeyDown}
          className="pr-10"
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Show hearing types"
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-navy-500 hover:text-navy-800 disabled:opacity-50"
          onClick={() => {
            if (open) {
              setOpen(false);
              setQuery(value);
              return;
            }
            setQuery(value);
            setOpen(true);
            inputRef.current?.focus();
          }}
        >
          <ChevronDown
            className={cn("h-4 w-4 transition", open && "rotate-180")}
          />
        </button>
      </div>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-navy-200 bg-white py-1 shadow-lg"
        >
          {flatOptions.length === 0 ? (
            <p className="px-3 py-2 text-sm text-navy-500">No matching hearing types</p>
          ) : (
            (() => {
              let optionIndex = 0;
              return filteredGroups.map((group) => (
                <div key={group.label}>
                  <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-navy-400">
                    {group.label}
                  </p>
                  {group.types.map((type) => {
                    const flatIndex = optionIndex++;
                    const isHighlighted = flatIndex === highlightIndex;
                    const isSelected = type === value;
                    return (
                      <button
                        key={type}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={cn(
                          "block w-full px-3 py-1.5 text-left text-sm",
                          isHighlighted || isSelected
                            ? "bg-navy-50 text-navy-900"
                            : "text-navy-700 hover:bg-navy-50"
                        )}
                        onMouseEnter={() => setHighlightIndex(flatIndex)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectType(type)}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              ));
            })()
          )}
        </div>
      )}
    </div>
  );
}
