import type { RosterEntry } from "@/lib/hris";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Manila",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const day = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function rosterHours(entry: RosterEntry) {
  return entry.kind === "SHIFT"
    ? `${clock.format(new Date(entry.startsAt))}–${clock.format(new Date(entry.endsAt))}`
    : "—";
}

export function rosterEndsNextDay(entry: RosterEntry) {
  return (
    entry.kind === "SHIFT" &&
    day.format(new Date(entry.endsAt)) > day.format(new Date(entry.startsAt))
  );
}
