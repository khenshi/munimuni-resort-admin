import type { BadgeTone } from "@/components/ui/badge";

const activeStatuses = new Set<string>(["Occupied", "In Progress", "Working"]);
const dangerStatuses = new Set<string>(["Maintenance", "Urgent"]);
const neutralStatuses = new Set<string>(["Available", "Completed", "Ready"]);

export function statusTone(status: string): BadgeTone {
  if (dangerStatuses.has(status)) return "danger";
  if (activeStatuses.has(status)) return "active";
  if (neutralStatuses.has(status)) return "neutral";
  return "muted";
}
