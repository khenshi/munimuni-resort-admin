"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

type Column = {
  /** Minimum content budget in pixels. Omit only for intentionally fluid layouts (weekly roster). */
  width?: number;
  mobileWidth?: number;
  /** Keep controls compact; other columns share extra space equally. */
  fixed?: boolean;
};

export function Table({
  label,
  columns,
  minWidth = 640,
  children,
  className = "",
  ...props
}: ComponentProps<"table"> & {
  label: string;
  columns?: Column[];
  minWidth?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 0, mobile: false });
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () =>
      setViewport({
        width: container.clientWidth,
        mobile: window.innerWidth < 640,
      });
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(container);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const fluid =
    !columns || columns.some((column) => column.width === undefined);
  const baseWidth = (column: Column) =>
    viewport.mobile ? (column.mobileWidth ?? column.width) : column.width;
  const budget =
    columns?.reduce((sum, column) => sum + (baseWidth(column) ?? 0), 0) ??
    minWidth;
  const expandingCount = columns?.filter((column) => !column.fixed).length ?? 0;
  const extra =
    fluid || !expandingCount
      ? 0
      : Math.max(0, viewport.width - budget) / expandingCount;
  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={`${label} table`}
      tabIndex={0}
      className="relative max-w-full overflow-x-auto rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
    >
      <table
        {...props}
        style={{ minWidth: fluid ? minWidth : budget, ...props.style }}
        className={`w-full table-fixed border-separate border-spacing-0 text-left text-sm ${className}`}
      >
        {columns && (
          <colgroup>
            {columns.map((column, index) => (
              <col
                key={index}
                style={{
                  width:
                    column.width === undefined
                      ? undefined
                      : (baseWidth(column) ?? 0) + (column.fixed ? 0 : extra),
                }}
              />
            ))}
          </colgroup>
        )}
        {children}
      </table>
    </div>
  );
}

export function TableHeader({
  className = "",
  ...props
}: ComponentProps<"thead">) {
  return (
    <thead
      {...props}
      className={`text-xs text-muted-foreground ${className}`}
    />
  );
}

export function TableBody(props: ComponentProps<"tbody">) {
  return <tbody {...props} />;
}

export function TableRow({ className = "", ...props }: ComponentProps<"tr">) {
  return <tr {...props} className={`group ${className}`} />;
}

type CellOptions = {
  align?: "left" | "right" | "center";
  sticky?: boolean | "left";
  numeric?: boolean;
};
const alignment = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};
const stickyClass = "sticky right-0 z-10 bg-surface";
const stickyLeftClass = "sticky left-0 z-10 bg-surface";

export function TableHead({
  align = "left",
  sticky = false,
  numeric = false,
  className = "",
  scope = "col",
  ...props
}: ComponentProps<"th"> & CellOptions) {
  return (
    <th
      {...props}
      scope={scope}
      className={`border-b border-border bg-surface px-3 py-3 align-middle font-semibold ${alignment[align]} ${numeric ? "tabular-nums" : ""} ${sticky === "left" ? stickyLeftClass : sticky ? stickyClass : ""} ${className}`}
    />
  );
}

export function TableCell({
  align = "left",
  sticky = false,
  numeric = false,
  wrap = false,
  className = "",
  ...props
}: ComponentProps<"td"> & CellOptions & { wrap?: boolean }) {
  return (
    <td
      {...props}
      className={`border-b border-border-soft px-3 py-3 align-middle group-last:border-b-0 [&_div]:min-w-0 ${alignment[align]} ${numeric ? `${wrap ? "" : "whitespace-nowrap"} tabular-nums` : ""} ${sticky === "left" ? stickyLeftClass : sticky ? stickyClass : ""} ${className}`}
    />
  );
}
