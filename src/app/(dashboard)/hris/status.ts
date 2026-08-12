import type { BadgeTone } from "@/components/ui/badge";

const activeStatuses = new Set<string>(["On Leave"]);
const dangerStatuses = new Set<string>(["Absent"]);
const neutralStatuses = new Set<string>(["Active", "Present", "Completed"]);

export function statusTone(status: string): BadgeTone {
  if (dangerStatuses.has(status)) return "danger";
  if (activeStatuses.has(status)) return "active";
  if (neutralStatuses.has(status)) return "neutral";
  return "muted";
}
