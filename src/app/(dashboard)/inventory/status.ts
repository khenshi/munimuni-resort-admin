import type { BadgeTone } from "@/components/ui/badge";

const activeStatuses = new Set<string>([]);
const dangerStatuses = new Set<string>(["Out of Stock"]);
const neutralStatuses = new Set<string>(["Available", "In Stock"]);

export function statusTone(status: string): BadgeTone {
  if (dangerStatuses.has(status)) return "danger";
  if (activeStatuses.has(status)) return "active";
  if (neutralStatuses.has(status)) return "neutral";
  return "muted";
}
