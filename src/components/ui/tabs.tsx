"use client";

import { useRef, type KeyboardEvent } from "react";

interface TabsProps {
  tabs: string[];
  active: string;
  onChange: (tab: string) => void;
  ariaLabel?: string;
  counts?: Partial<Record<string, number | null>>;
}

export function Tabs({
  tabs,
  active,
  onChange,
  ariaLabel = "Sections",
  counts,
}: TabsProps) {
  const buttonsRef = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();

    let nextIndex = index;
    if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;

    onChange(tabs[nextIndex]);
    buttonsRef.current[nextIndex]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="mb-[22px] flex max-w-full w-fit flex-wrap gap-0.5 overflow-x-auto rounded-[10px] border border-border bg-background p-[3px]"
    >
      {tabs.map((tab, index) => {
        const isActive = active === tab;
        const count = counts?.[tab];
        const showCount = typeof count === "number" && count > 0;
        return (
          <button
            ref={(button) => {
              buttonsRef.current[index] = button;
            }}
            key={tab}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={showCount ? `${tab} (${count})` : tab}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`cursor-pointer rounded-lg border-0 px-3.5 py-[7px] font-body text-[13px] tracking-[-0.01em] transition-all duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 ${
              isActive
                ? "bg-surface font-semibold text-foreground shadow-sm"
                : "bg-transparent font-medium text-muted-foreground"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {tab}
              {showCount && <span className="tabular-nums">({count})</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
