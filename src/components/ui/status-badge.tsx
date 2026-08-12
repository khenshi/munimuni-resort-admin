type StatusTone = "neutral" | "muted" | "active" | "danger";

const statusTones: Record<string, StatusTone> = {
  Available: "neutral",
  "In Stock": "neutral",
  Active: "neutral",
  Confirmed: "neutral",
  "Fully Paid": "neutral",
  Completed: "neutral",
  Returned: "neutral",
  Present: "neutral",
  Resolved: "neutral",
  "Checked Out": "neutral",
  Ready: "neutral",
  Occupied: "active",
  "In-House": "active",
  "In Progress": "active",
  "Check-in": "active",
  Working: "active",
  Upcoming: "active",
  "On Leave": "active",
  "Partially Paid": "muted",
  Pending: "muted",
  "Low Stock": "muted",
  Cleaning: "muted",
  Late: "muted",
  Reserved: "muted",
  "Check-out": "muted",
  Overdue: "danger",
  "Out of Stock": "danger",
  Cancelled: "danger",
  Maintenance: "danger",
  Absent: "danger",
  Damaged: "danger",
  Urgent: "danger",
};

const toneClasses: Record<StatusTone, string> = {
  neutral: "bg-background text-status-neutral [&>span]:bg-status-neutral",
  muted: "bg-background text-foreground-muted [&>span]:bg-muted-foreground",
  active: "bg-primary-soft text-primary [&>span]:bg-primary",
  danger: "bg-destructive-soft text-destructive [&>span]:bg-destructive",
};

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const tone = statusTones[status] ?? "muted";

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-[3px] pr-[9px] pl-[7px] text-xs font-semibold tracking-[-0.01em] ${toneClasses[tone]}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" />
      {status}
    </span>
  );
}
