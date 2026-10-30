import {
  dateRangeForPreset,
  manilaToday,
  type DateRangePreset,
} from "./hris-filter-controls";

export const leaveDatePresets: ReadonlyArray<{
  value: DateRangePreset;
  label: string;
}> = [
  { value: "today", label: "Today" },
  { value: "next-90-days", label: "Upcoming 90 days" },
  { value: "last-90-days", label: "Past 90 days" },
  { value: "custom", label: "Custom range" },
];

export function leaveDateRangeForPreset(
  preset: Exclude<DateRangePreset, "custom">,
  reference = manilaToday(),
) {
  if (preset !== "this-month") return dateRangeForPreset(preset, reference);
  const next = dateRangeForPreset("next-month", reference);
  const end = new Date(`${next.from}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() - 1);
  return {
    from: `${reference.slice(0, 7)}-01`,
    to: end.toISOString().slice(0, 10),
  };
}
