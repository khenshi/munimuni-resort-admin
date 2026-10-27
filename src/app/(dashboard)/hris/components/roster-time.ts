import type { RosterEntry } from "@/lib/hris";

const displayClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const inputClock = new Intl.DateTimeFormat("en-GB", {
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
    ? `${displayClock.format(new Date(entry.startsAt))}–${displayClock.format(new Date(entry.endsAt))}`
    : "—";
}

export function rosterEndsNextDay(entry: RosterEntry) {
  return (
    entry.kind === "SHIFT" &&
    day.format(new Date(entry.endsAt)) > day.format(new Date(entry.startsAt))
  );
}

export function rosterClock(value: string) {
  return inputClock.format(new Date(value));
}
export function rosterAddDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function moveRosterEntry(
  entry: RosterEntry,
  staffId: string,
  date: string,
): RosterEntry {
  if (entry.kind === "DAY_OFF") return { staffId, date, kind: entry.kind };
  const delta =
    Date.parse(`${date}T00:00:00Z`) - Date.parse(`${entry.date}T00:00:00Z`);
  return {
    ...entry,
    staffId,
    date,
    startsAt: new Date(Date.parse(entry.startsAt) + delta).toISOString(),
    endsAt: new Date(Date.parse(entry.endsAt) + delta).toISOString(),
  };
}
