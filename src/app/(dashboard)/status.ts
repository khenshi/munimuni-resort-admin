import type { BadgeTone } from "@/components/ui/badge";

const activeStatuses = new Set<string>([
  "Occupied",
  "In-House",
  "In Progress",
  "Check-in",
  "Working",
  "Upcoming",
  "On Leave",
]);
const dangerStatuses = new Set<string>([
  "Overdue",
  "Out of Stock",
  "Cancelled",
  "Maintenance",
  "Absent",
  "Damaged",
  "Urgent",
]);
const neutralStatuses = new Set<string>([
  "Available",
  "In Stock",
  "Active",
  "Confirmed",
  "Fully Paid",
  "Completed",
  "Returned",
  "Present",
  "Resolved",
  "Checked Out",
  "Ready",
]);

export function statusTone(status: string): BadgeTone {
  if (dangerStatuses.has(status)) return "danger";
  if (activeStatuses.has(status)) return "active";
  if (neutralStatuses.has(status)) return "neutral";
  return "muted";
}
