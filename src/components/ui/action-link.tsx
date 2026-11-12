"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import { Eye, type LucideIcon } from "lucide-react";
import { useActionAppearance } from "./action-appearance";

export function ActionLink({
  children,
  icon: Icon = Eye,
  ...props
}: Omit<ComponentProps<typeof Link>, "children"> & {
  children: string;
  icon?: LucideIcon;
}) {
  const appearance = useActionAppearance();
  const id = useId();
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  useEffect(() => {
    if (!position) return;
    const dismiss = () => setPosition(null);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [position]);
  function reveal(element: HTMLAnchorElement) {
    const rect = element.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 192)),
      top:
        rect.bottom + 38 < window.innerHeight
          ? rect.bottom + 6
          : Math.max(8, rect.top - 34),
    });
  }
  return (
    <>
      <Link
        {...props}
        aria-label={children}
        aria-describedby={position ? id : undefined}
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border no-underline transition-[background-color] duration-150 hover:bg-background focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 ${
          appearance === "segment"
            ? "border-transparent bg-transparent"
            : "border-border bg-surface"
        }`}
        onPointerEnter={(event) => reveal(event.currentTarget)}
        onPointerLeave={() => setPosition(null)}
        onFocus={(event) => reveal(event.currentTarget)}
        onBlur={() => setPosition(null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setPosition(null);
        }}
      >
        <Icon
          size={17}
          strokeWidth={1.75}
          aria-hidden="true"
          className="text-primary"
        />
      </Link>
      {position &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            style={position}
            className="pointer-events-none fixed z-1100 max-w-48 rounded-md border border-border bg-surface px-2 py-1 text-xs text-foreground shadow-sm"
          >
            {children}
          </span>,
          document.body,
        )}
    </>
  );
}
