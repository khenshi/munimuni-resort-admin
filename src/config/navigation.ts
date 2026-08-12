import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  House,
  LayoutDashboard,
  LifeBuoy,
  Package,
  UserRound,
  UsersRound,
} from "lucide-react";

export interface NavigationItem {
  key:
    | "dashboard"
    | "bookings"
    | "front-desk"
    | "guests"
    | "payments"
    | "equipment"
    | "inventory"
    | "housekeeping"
    | "hris";
  label: string;
  href: string;
  icon: LucideIcon;
}

interface NavigationGroup {
  label?: string;
  items: NavigationItem[];
}

export const navigation: NavigationGroup[] = [
  {
    items: [
      {
        key: "dashboard",
        label: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        key: "bookings",
        label: "Bookings",
        href: "/bookings",
        icon: CalendarDays,
      },
      {
        key: "front-desk",
        label: "Front Desk",
        href: "/front-desk",
        icon: House,
      },
      {
        key: "guests",
        label: "Guests",
        href: "/guests",
        icon: UsersRound,
      },
    ],
  },
  {
    label: "Finance",
    items: [
      {
        key: "payments",
        label: "Payments",
        href: "/payments",
        icon: CreditCard,
      },
    ],
  },
  {
    label: "Property",
    items: [
      {
        key: "equipment",
        label: "Equipment",
        href: "/equipment",
        icon: LifeBuoy,
      },
      {
        key: "inventory",
        label: "Inventory",
        href: "/inventory",
        icon: Package,
      },
      {
        key: "housekeeping",
        label: "Housekeeping",
        href: "/housekeeping",
        icon: ClipboardCheck,
      },
    ],
  },
  {
    label: "People",
    items: [
      {
        key: "hris",
        label: "Team",
        href: "/hris",
        icon: UserRound,
      },
    ],
  },
];

export type Page = NavigationItem["key"];

export function pathToPage(pathname: string): Page {
  const item = navigation
    .flatMap((group) => group.items)
    .find(({ href }) =>
      href === "/" ? pathname === "/" : pathname.startsWith(href),
    );

  return item?.key ?? "dashboard";
}
