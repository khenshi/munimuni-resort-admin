export interface RevisionDetail {
  label: string;
  before: string;
  after: string;
  note?: string;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function at(value: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (current, key) => (record(current) ? current[key] : undefined),
      value,
    );
}
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return (
      a.length === b.length && a.every((value, index) => same(value, b[index]))
    );
  if (!record(a) || !record(b)) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => same(a[key], b[key]));
}
function text(value: unknown): string {
  if (value === undefined) return "Not recorded";
  if (value === null || value === "") return "Not provided";
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "Not recorded";
}
function money(value: unknown): string {
  if (typeof value !== "string" || !/^-?\d+(?:\.\d{1,2})?$/.test(value))
    return text(undefined);
  const [whole, fraction = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction.padEnd(2, "0")}`;
}
function date(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return text(undefined);
  const parsed = new Date(`${value}T00:00:00+08:00`);
  return Number.isNaN(parsed.getTime())
    ? text(undefined)
    : new Intl.DateTimeFormat("en-PH", {
        dateStyle: "medium",
        timeZone: "Asia/Manila",
      }).format(parsed);
}
function time(value: unknown): string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
    return text(undefined);
  const [hour, minute] = value.split(":");
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? "AM" : "PM"}`;
}
function label(value: unknown): string {
  const labels: Record<string, string> = {
    CONFIRMED: "Confirmed",
    CHECKED_IN: "Checked in",
    CHECKED_OUT: "Checked out",
    CANCELLED: "Cancelled",
    PENDING: "Pending",
    DAY_TOUR: "Day tour",
    OVERNIGHT: "Overnight",
    PER_PERSON: "Per person",
    FIXED: "Fixed price",
  };
  return typeof value === "string"
    ? (labels[value] ?? value.replaceAll("_", " ").toLowerCase())
    : text(value);
}
function list(
  value: unknown,
  describe: (item: Record<string, unknown>) => string,
): string {
  if (!Array.isArray(value)) return text(undefined);
  if (!value.length) return "None";
  return value
    .map((item) => (record(item) ? describe(item) : "Details not recorded"))
    .join("; ");
}
type Field = {
  path: string;
  label: string;
  format?: (value: unknown) => string;
};
const fields: Field[] = [
  { path: "status", label: "Booking status", format: label },
  { path: "package.name", label: "Package" },
  { path: "package.type", label: "Booking type", format: label },
  { path: "stay.startDate", label: "Arrival", format: date },
  { path: "stay.endDate", label: "Departure", format: date },
  { path: "stay.guestCount", label: "Guest count" },
  { path: "stay.numberOfNights", label: "Nights" },
  { path: "schedule.checkInTime", label: "Check-in time", format: time },
  { path: "schedule.checkOutTime", label: "Check-out time", format: time },
  { path: "contact.firstName", label: "Contact first name" },
  { path: "contact.lastName", label: "Contact last name" },
  { path: "contact.email", label: "Email" },
  { path: "contact.phone", label: "Phone" },
  { path: "specialRequests", label: "Special requests" },
  { path: "package.pricingMode", label: "Pricing", format: label },
  { path: "package.basePrice", label: "Package rate", format: money },
  {
    path: "package.additionalGuestPrice",
    label: "Additional guest rate",
    format: money,
  },
  {
    path: "package.entrancePricePerGuest",
    label: "Entrance rate per guest",
    format: money,
  },
  { path: "package.includedGuests", label: "Included guests" },
  { path: "pricing.packageSubtotal", label: "Package subtotal", format: money },
  {
    path: "pricing.entranceSubtotal",
    label: "Entrance subtotal",
    format: money,
  },
  {
    path: "pricing.chargedAdditionalGuestCount",
    label: "Charged additional guests",
  },
  {
    path: "pricing.additionalGuestSubtotal",
    label: "Additional guest subtotal",
    format: money,
  },
  { path: "pricing.extrasSubtotal", label: "Extras subtotal", format: money },
  { path: "pricing.discountAmount", label: "Discount", format: money },
  { path: "pricing.voucher.code", label: "Voucher" },
  { path: "pricing.totalAmount", label: "Booking total", format: money },
  {
    path: "extras",
    label: "Extras",
    format: (v) =>
      list(
        v,
        (x) =>
          `${text(x.quantity)} × ${text(x.name)} · ${money(x.unitPrice)} each · ${money(x.subtotal)}`,
      ),
  },
  {
    path: "package.inclusions",
    label: "Inclusions",
    format: (v) => list(v, (x) => text(x.text)),
  },
  {
    path: "package.accommodationRequirements",
    label: "Accommodation requirements",
    format: (v) =>
      list(v, (x) => `${text(x.quantity)} × ${text(x.accommodationTypeName)}`),
  },
  {
    path: "assignments",
    label: "Unit assignments",
    format: (v) =>
      Array.isArray(v)
        ? `${v.length} assigned ${v.length === 1 ? "unit" : "units"}`
        : text(undefined),
  },
  {
    path: "additionalCharges",
    label: "Additional charges",
    format: (v) => list(v, (x) => money(x.subtotal)),
  },
];
export function summarizeRevision(
  before: unknown,
  after: unknown,
  initial: boolean,
): RevisionDetail[] {
  if (!initial && !record(after)) return [];
  const snapshot = initial && !record(after) ? before : after;
  return fields.flatMap(({ path, label, format = text }) => {
    const previous = at(before, path);
    const current = at(snapshot, path);
    if (initial ? current === undefined : same(previous, current)) return [];
    const from = previous == null ? text(previous) : format(previous);
    const to = current == null ? text(current) : format(current);
    return [
      {
        label,
        before: from,
        after: to,
        ...(!initial && from === to
          ? {
              note: "Details changed; this record does not include a readable breakdown.",
            }
          : {}),
      },
    ];
  });
}
