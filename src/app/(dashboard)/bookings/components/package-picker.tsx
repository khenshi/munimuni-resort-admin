"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Input, StatusBadge } from "@/components/ui";
import { formatPackagePrice } from "@/lib/catalog/public-catalog-api";
import type { PublicPackage } from "@/lib/catalog/types";

function startingPrice(item: PublicPackage) {
  const prices = (
    item.pricingMode === "FIXED"
      ? [item.basePrice]
      : [item.weekdayPricePerGuest, item.weekendPricePerGuest]
  ).filter(
    (value): value is string =>
      typeof value === "string" && /^\d+(?:\.\d{1,2})?$/.test(value),
  );
  const minorUnits = (value: string) => {
    const [whole, fraction = ""] = value.split(".");
    return BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
  };
  const lowest = prices.reduce<string | null>(
    (best, price) =>
      best === null || minorUnits(price) < minorUnits(best) ? price : best,
    null,
  );
  return lowest === null
    ? "Price unavailable"
    : `From ${formatPackagePrice(lowest, item.pricingMode).replace(" per package", item.type === "OVERNIGHT" ? " per night" : " per package")}`;
}

export function PackagePicker({
  packages,
  value,
  onChange,
  disabled = false,
  error,
  autoOpen = false,
}: {
  packages: PublicPackage[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  error?: string;
  autoOpen?: boolean;
}) {
  const id = useId();
  const searchId = `${id}-search`;
  const listId = `${id}-list`;
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(autoOpen);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const selected = packages.find((item) => item.id === value);
  const normalizedSearch =
    search === selected?.name ? "" : search.trim().toLowerCase();
  const results = packages.filter((item) =>
    `${item.name} ${item.type === "DAY_TOUR" ? "Day tour" : "Overnight"}`
      .toLowerCase()
      .includes(normalizedSearch),
  );
  const expanded = open && !disabled;

  useEffect(() => {
    if (!expanded) return;
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [expanded, searchId]);
  useEffect(() => {
    if (expanded)
      document
        .getElementById(`${listId}-${active}`)
        ?.scrollIntoView?.({ block: "nearest" });
  }, [active, expanded, listId]);

  function close() {
    setOpen(false);
  }
  function choose(item: PublicPackage) {
    onChange(item.id);
    setSearch(item.name);
    close();
  }

  return (
    <div
      ref={root}
      className="min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOpen(false);
      }}
    >
      <p
        id={labelId}
        className="mb-1.5 text-[12.5px] font-semibold text-foreground-soft"
      >
        Package
        <span aria-hidden="true" className="ml-[3px] text-destructive">
          *
        </span>
      </p>
      <div className="relative">
        <Input
          id={searchId}
          role="combobox"
          aria-labelledby={labelId}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-required="true"
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={
            expanded && results[active] ? `${listId}-${active}` : undefined
          }
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          disabled={disabled}
          placeholder="Choose a package"
          autoComplete="off"
          value={open ? search : (selected?.name ?? search)}
          className="pr-9"
          onFocus={() => {
            setSearch(selected?.name ?? search);
            setActive(0);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setSearch(event.target.value);
            setActive(0);
            setOpen(true);
            if (value) onChange("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && expanded) {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
            if (["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) {
              if (!expanded && event.key === "Enter") return;
              event.preventDefault();
              if (!expanded) {
                setSearch(selected?.name ?? search);
                setOpen(true);
                setActive(0);
                return;
              }
              if (event.key === "ArrowDown")
                setActive((index) =>
                  Math.max(0, Math.min(index + 1, results.length - 1)),
                );
              if (event.key === "ArrowUp")
                setActive((index) => Math.max(index - 1, 0));
              if (event.key === "Enter" && results[active])
                choose(results[active]);
            }
          }}
        />
        <ChevronDown
          aria-hidden="true"
          size={15}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
        />
      </div>
      {selected && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {selected.type === "DAY_TOUR" ? "Day tour" : "Overnight"} ·{" "}
          {startingPrice(selected)}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-xs text-destructive"
        >
          {error}
        </p>
      )}
      {expanded && (
        <div className="mt-2 overflow-hidden rounded-xl border border-border bg-surface">
          <div
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            className="max-h-60 overflow-y-auto overscroll-contain p-1.5"
          >
            {results.map((item, index) => (
              <button
                key={item.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={item.id === value}
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(item)}
                onMouseEnter={() => setActive(index)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left focus-visible:outline-primary ${index === active ? "bg-primary-soft" : "hover:bg-background"}`}
              >
                <span className="min-w-0 flex-1">
                  <span
                    className="block truncate text-sm font-semibold"
                    title={item.name}
                  >
                    {item.name}
                  </span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <StatusBadge tone="neutral">
                      {item.type === "DAY_TOUR" ? "Day tour" : "Overnight"}
                    </StatusBadge>
                    <span className="text-xs text-muted-foreground">
                      {startingPrice(item)}
                    </span>
                  </span>
                </span>
                {item.id === value && (
                  <Check
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-primary"
                  />
                )}
              </button>
            ))}
          </div>
          {results.length === 0 && (
            <p
              role="status"
              className="px-4 py-5 text-center text-sm text-muted-foreground"
            >
              No packages match your search.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
