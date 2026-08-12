import type { BadgeTone } from "@/components/ui/badge";

const activeStatuses = new Set<string>(["Occupied"]);
const dangerStatuses = new Set<string>([
  "Out of Stock",
  "Cancelled",
  "Maintenance",
]);
const neutralStatuses = new Set<string>([
  "Available",
  "In Stock",
  "Active",
  "Confirmed",
  "Fully Paid",
]);

export function statusTone(status: string): BadgeTone {
  if (dangerStatuses.has(status)) return "danger";
  if (activeStatuses.has(status)) return "active";
  if (neutralStatuses.has(status)) return "neutral";
  return "muted";
}
