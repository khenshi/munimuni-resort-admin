import type { ReactNode } from "react";

export type StatusTone =
  "success" | "warning" | "danger" | "info" | "expired" | "neutral";

interface StatusBadgeProps {
  children: ReactNode;
  tone?: StatusTone;
  className?: string;
}

export function statusTone(status: string): StatusTone {
  const normalized = status.toUpperCase();
  if (
    [
      "CONFIRMED",
      "APPROVED",
      "ACTIVE",
      "AVAILABLE",
      "PAID",
      "SATISFIED",
      "COMPLETED",
      "GOOD",
      "NEW",
    ].includes(normalized)
  )
    return "success";
  if (
    [
      "PENDING",
      "PARTIALLY_PAID",
      "MAINTENANCE",
      "FAIR",
      "OUTSTANDING",
      "UNPAID",
      "PROCESSING",
    ].includes(normalized)
  )
    return "warning";
  if (normalized === "EXPIRED") return "expired";
  if (
    ["REJECTED", "FAILED", "DAMAGED", "OVERDUE", "SUSPENDED", "POOR"].includes(
      normalized,
    )
  )
    return "danger";
  if (["ASSIGNED", "IN_USE", "RENTED", "REFUNDED"].includes(normalized))
    return "info";
  return "neutral";
}

const toneClasses: Record<StatusTone, string> = {
  success: "border-success-border bg-success-soft text-success",
  warning: "border-warning-border bg-warning-soft text-warning",
  danger: "border-destructive-border bg-destructive-soft text-destructive",
  info: "border-info-border bg-info-soft text-info",
  expired: "border-expired-border bg-expired-soft text-expired",
  neutral:
    "border-status-neutral-border bg-status-neutral-soft text-status-neutral",
};

export function StatusBadge({
  children,
  tone = "neutral",
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold leading-none ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
