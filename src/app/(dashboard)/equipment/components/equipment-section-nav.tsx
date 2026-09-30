"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";

export function EquipmentSectionNav({
  active,
}: {
  active: "categories" | "types" | "assets" | "rentals";
}) {
  const { user } = useAuth();
  const catalog = hasPermission(user, permissions.equipmentRead);
  const rentals = hasPermission(user, permissions.rentalsRead);
  const items = [
    {
      key: "categories",
      label: "Categories",
      href: "/equipment",
      visible: catalog,
    },
    {
      key: "types",
      label: "Equipment profiles",
      href: "/equipment/types",
      visible: catalog,
    },
    {
      key: "assets",
      label: "Individual assets",
      href: "/equipment/assets",
      visible: catalog,
    },
    {
      key: "rentals",
      label: "Rentals",
      href: "/equipment/rentals",
      visible: rentals,
    },
  ] as const;
  return (
    <nav
      aria-label="Equipment catalog sections"
      className="mb-5 flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
    >
      {items
        .filter((item) => item.visible)
        .map((item) => (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active === item.key ? "page" : undefined}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active === item.key ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {item.label}
          </Link>
        ))}
    </nav>
  );
}
