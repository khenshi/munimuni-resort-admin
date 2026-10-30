import { expect, it } from "vitest";
import { leaveDateRangeForPreset } from "@/app/(dashboard)/hris/components/leave-filters";
import { dateRangeForPreset } from "@/app/(dashboard)/hris/components/hris-filter-controls";

it.each([
  ["next-90-days", "2026-10-30", "2026-10-30", "2027-01-27"],
  ["next-7-days", "2026-12-30", "2026-12-30", "2027-01-05"],
  ["next-30-days", "2026-10-30", "2026-10-30", "2026-11-28"],
  ["this-month", "2028-02-15", "2028-02-01", "2028-02-29"],
  ["next-month", "2026-12-30", "2027-01-01", "2027-01-31"],
] as const)(
  "resolves %s across calendar boundaries",
  (preset, reference, from, to) => {
    expect(leaveDateRangeForPreset(preset, reference)).toEqual({ from, to });
  },
);

it("preserves Attendance's month-to-date behavior", () => {
  expect(dateRangeForPreset("this-month", "2026-10-30")).toEqual({
    from: "2026-10-01",
    to: "2026-10-30",
  });
});
