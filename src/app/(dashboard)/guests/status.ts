import type { BadgeTone } from "@/components/ui/badge";

const activeStatuses = new Set<string>(["In-House"]);
const dangerStatuses = new Set<string>([]);
const neutralStatuses = new Set<string>([
  "Active",
  "Completed",
  "Checked Out",
  "Resolved",
]);

export function statusTone(status: string): BadgeTone {
  if (dangerStatuses.has(status)) return "danger";
  if (activeStatuses.has(status)) return "active";
  if (neutralStatuses.has(status)) return "neutral";
  return "muted";
}
