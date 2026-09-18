import type { ReactNode } from "react";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

interface StatusBadgeProps {
  children: ReactNode;
  tone?: StatusTone;
  showDot?: boolean;
  className?: string;
}

const toneClasses: Record<StatusTone, string> = {
  success: "border-success-border bg-success-soft text-success",
  warning: "border-warning-border bg-warning-soft text-warning",
  danger: "border-destructive-border bg-destructive-soft text-destructive",
  info: "border-info-border bg-info-soft text-info",
  neutral:
    "border-status-neutral-border bg-status-neutral-soft text-status-neutral",
};

const dotClasses: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  info: "bg-info",
  neutral: "bg-status-neutral",
};

export function StatusBadge({
  children,
  tone = "neutral",
  showDot = true,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold leading-none ${toneClasses[tone]} ${className}`}
    >
      {showDot && (
        <span
          aria-hidden="true"
          className={`size-1.5 shrink-0 rounded-full ${dotClasses[tone]}`}
        />
      )}
      {children}
    </span>
  );
}
