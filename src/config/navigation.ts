import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  CalendarOff,
  FileClock,
  ClipboardCheck,
  CreditCard,
  House,
  LayoutDashboard,
  LifeBuoy,
  Hotel,
  Package,
  Tags,
  TicketPercent,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";
import { permissions, type Permission } from "@/lib/auth/permissions";

export interface NavigationItem {
  key:
    | "dashboard"
    | "bookings"
    | "booking-date-blocks"
    | "booking-changes"
    | "front-desk"
    | "guests"
    | "payments"
    | "payment-management"
    | "equipment"
    | "accommodations"
    | "packages"
    | "vouchers"
    | "booking-extras"
    | "inventory"
    | "housekeeping"
    | "hris"
    | "my-hris"
    | "staff-access"
    | "settings"
    | "audit-logs";
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: Permission;
  anyOf?: readonly Permission[];
  requiredRole?: string;
}

interface NavigationGroup {
  label?: string;
  items: NavigationItem[];
}

export const navigation: NavigationGroup[] = [
  {
    items: [
      {
        key: "my-hris",
        label: "My schedule",
        href: "/my-hris",
        icon: CalendarDays,
      },
      {
        key: "dashboard",
        label: "Dashboard",
        href: "/dashboard",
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
        permission: permissions.reservationsRead,
      },
      {
        key: "booking-changes",
        label: "Booking changes",
        href: "/booking-changes",
        icon: FileClock,
        permission: permissions.reservationsReviewRequests,
      },
      {
        key: "booking-date-blocks",
        label: "Booking date blocks",
        href: "/booking-date-blocks",
        icon: CalendarOff,
        permission: permissions.reservationsBlockDates,
      },
      {
        key: "front-desk",
        label: "Front Desk",
        href: "/front-desk",
        icon: House,
        permission: permissions.reservationsRead,
      },
      {
        key: "guests",
        label: "Guests",
        href: "/guests",
        icon: UsersRound,
        permission: permissions.guestsRead,
      },
    ],
  },
  {
    label: "Finance",
    items: [
      {
        key: "payments",
        label: "Financial Reports",
        href: "/payments",
        icon: CreditCard,
        anyOf: [permissions.revenueRead, permissions.paymentsRead],
      },
      {
        key: "payment-management",
        label: "Payment Review",
        href: "/payment-management",
        icon: ClipboardCheck,
        permission: permissions.paymentsReview,
      },
    ],
  },
  {
    label: "Property",
    items: [
      {
        key: "accommodations",
        label: "Accommodations",
        href: "/accommodations",
        icon: Hotel,
        permission: permissions.accommodationsRead,
      },
      {
        key: "packages",
        label: "Packages",
        href: "/packages",
        icon: Tags,
        permission: permissions.packagesRead,
      },
      {
        key: "vouchers",
        label: "Vouchers",
        href: "/vouchers",
        icon: TicketPercent,
        permission: permissions.vouchersRead,
      },
      {
        key: "booking-extras",
        label: "Booking extras",
        href: "/booking-extras",
        icon: Sparkles,
        permission: permissions.bookingExtrasRead,
      },
      {
        key: "equipment",
        label: "Rental Equipment",
        href: "/equipment",
        icon: LifeBuoy,
        anyOf: [permissions.equipmentRead, permissions.rentalsRead],
      },
      {
        key: "inventory",
        label: "Inventory",
        href: "/inventory",
        icon: Package,
        permission: permissions.housekeepingInventoryRead,
      },
      {
        key: "housekeeping",
        label: "Housekeeping",
        href: "/housekeeping",
        icon: ClipboardCheck,
        permission: permissions.housekeepingRead,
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
        anyOf: [
          permissions.hrisRead,
          permissions.staffRead,
          permissions.hrisSchedule,
          permissions.hrisAttendance,
          permissions.hrisLeave,
        ],
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        key: "staff-access",
        label: "Staff access",
        href: "/staff-access",
        icon: ShieldCheck,
        permission: permissions.usersRead,
      },
      {
        key: "settings",
        label: "Resort settings",
        href: "/settings",
        icon: SlidersHorizontal,
        permission: permissions.settingsRead,
      },
      {
        key: "audit-logs",
        label: "Audit logs",
        href: "/audit-logs",
        icon: ScrollText,
        permission: permissions.auditRead,
        requiredRole: "SUPERADMIN",
      },
    ],
  },
];

export type Page = NavigationItem["key"];

export function pathToPage(pathname: string): Page {
  const item = navigation
    .flatMap((group) => group.items)
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((first, second) => second.href.length - first.href.length)[0];

  return item?.key ?? "dashboard";
}
