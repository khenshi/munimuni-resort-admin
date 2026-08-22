import Link from "next/link";

export function EquipmentSectionNav({
  active,
}: {
  active: "categories" | "types" | "assets";
}) {
  const items = [
    { key: "categories", label: "Categories", href: "/equipment" },
    { key: "types", label: "Equipment profiles", href: "/equipment/types" },
    { key: "assets", label: "Individual assets", href: "/equipment/assets" },
  ] as const;
  return (
    <nav
      aria-label="Equipment catalog sections"
      className="mb-5 flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
    >
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={active === item.key ? "page" : undefined}
          className={`rounded-lg px-3.5 py-2 text-sm font-semibold no-underline ${active === item.key ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
