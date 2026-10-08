import { listDuties } from "./hris-api";
import type { HrisDuty, HrisLeave } from "./types";

function nextDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Preview only: reviewLeave rechecks overlap and attendance transactionally. */
export async function listLeaveConflictingDuties(
  leave: Pick<HrisLeave, "staffId" | "from" | "to">,
): Promise<HrisDuty[]> {
  // Backend shifts last at most 24 hours. Include the previous duty date for
  // shifts crossing into the first leave date, and respect the 93-day read limit.
  const ranges: Array<{ from: string; to: string; staffId: string }> = [];
  for (let from = nextDate(leave.from, -1); from <= leave.to;) {
    const to = nextDate(from, 92) < leave.to ? nextDate(from, 92) : leave.to;
    ranges.push({ from, to, staffId: leave.staffId });
    from = nextDate(to, 1);
  }
  const duties = (
    await Promise.all(ranges.map((query) => listDuties(query)))
  ).flat();
  const startsAt = Date.parse(`${leave.from}T00:00:00+08:00`);
  const endsAt = Date.parse(`${nextDate(leave.to, 1)}T00:00:00+08:00`);
  return duties.filter(
    (duty) =>
      duty.staffId === leave.staffId &&
      duty.kind === "SHIFT" &&
      !duty.released &&
      duty.startsAt !== null &&
      duty.endsAt !== null &&
      Date.parse(duty.startsAt) < endsAt &&
      Date.parse(duty.endsAt) > startsAt,
  );
}
