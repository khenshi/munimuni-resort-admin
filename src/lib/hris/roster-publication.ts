import type { HrisDuty, RosterEntry } from "./types";

export function attendanceAffectedByRoster(
  duties: HrisDuty[],
  entries: RosterEntry[],
) {
  return duties.filter((duty) => {
    if (!duty.attendance) return false;
    const entry = entries.find(
      (item) => item.staffId === duty.staffId && item.date === duty.date,
    );
    if (duty.released && !entry) return false;
    return (
      !entry ||
      entry.kind !== duty.kind ||
      (entry.kind === "SHIFT" &&
        (Date.parse(entry.startsAt) !== Date.parse(duty.startsAt ?? "") ||
          Date.parse(entry.endsAt) !== Date.parse(duty.endsAt ?? "")))
    );
  });
}
