import type { BadgeTone } from "@/components/ui/badge";

const activeStatuses = new Set<string>(["In Progress"]);
const dangerStatuses = new Set<string>(["Overdue", "Maintenance", "Damaged"]);
const neutralStatuses = new Set<string>([
  "Available",
  "Active",
  "Returned",
  "Completed",
]);

export function statusTone(status: string): BadgeTone {
  if (dangerStatuses.has(status)) return "danger";
  if (activeStatuses.has(status)) return "active";
  if (neutralStatuses.has(status)) return "neutral";
  return "muted";
}
