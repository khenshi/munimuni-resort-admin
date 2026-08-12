export type Page =
  | "dashboard"
  | "bookings"
  | "front-desk"
  | "guests"
  | "payments"
  | "equipment"
  | "inventory"
  | "housekeeping"
  | "hris";

export const HREF: Record<Page, string> = {
  dashboard: "/",
  bookings: "/bookings",
  "front-desk": "/front-desk",
  guests: "/guests",
  payments: "/payments",
  equipment: "/equipment",
  inventory: "/inventory",
  housekeeping: "/housekeeping",
  hris: "/hris",
};

export const PAGE_LABELS: Record<Page, string> = {
  dashboard: "Dashboard",
  bookings: "Bookings",
  "front-desk": "Front Desk",
  guests: "Guests",
  payments: "Payments",
  equipment: "Equipment",
  inventory: "Inventory",
  housekeeping: "Housekeeping",
  hris: "Team",
};

export const groups: { label: string; pages: Page[] }[] = [
  { label: "", pages: ["dashboard"] },
  { label: "Operations", pages: ["bookings", "front-desk", "guests"] },
  { label: "Finance", pages: ["payments"] },
  { label: "Property", pages: ["equipment", "inventory", "housekeeping"] },
  { label: "People", pages: ["hris"] },
];

export function pathToPage(pathname: string): Page {
  if (pathname === "/" || pathname === "") return "dashboard";
  const segment = pathname.replace(/^\//, "").split("/")[0];
  const match = (Object.keys(HREF) as Page[]).find(
    (p) => HREF[p] === `/${segment}` || HREF[p] === pathname,
  );
  return match ?? "dashboard";
}
