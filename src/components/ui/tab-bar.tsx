"use client";

import { useRef, type KeyboardEvent } from "react";

interface TabBarProps {
  tabs: string[];
  active: string;
  onChange: (tab: string) => void;
  ariaLabel?: string;
}

export function TabBar({
  tabs,
  active,
  onChange,
  ariaLabel = "Sections",
}: TabBarProps) {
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
      style={{
        display: "flex",
        gap: 2,
        background: "var(--bg)",
        borderRadius: 10,
        padding: 3,
        marginBottom: 22,
        width: "fit-content",
        flexWrap: "wrap",
        border: "1px solid var(--border)",
      }}
    >
      {tabs.map((tab, index) => {
        const isActive = active === tab;
        return (
          <button
            ref={(button) => {
              buttonsRef.current[index] = button;
            }}
            key={tab}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            style={{
              padding: "7px 14px",
              fontSize: 13,
              fontWeight: isActive ? 600 : 500,
              borderRadius: 8,
              border: "none",
              background: isActive ? "var(--surface)" : "transparent",
              color: isActive ? "var(--ink)" : "var(--muted)",
              cursor: "pointer",
              boxShadow: isActive ? "var(--shadow-sm)" : "none",
              fontFamily: "var(--font-body)",
              transition: "all 0.12s",
              letterSpacing: "-0.01em",
            }}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );
}
