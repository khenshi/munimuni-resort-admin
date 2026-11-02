import Link from "next/link";

export function InventorySectionNav({
  active,
}: {
  active: "materials" | "movements";
}) {
  const items = [
    { key: "movements", label: "Movements", href: "/inventory" },
    { key: "materials", label: "Materials", href: "/inventory/materials" },
  ] as const;

  return (
    <nav
      aria-label="Inventory sections"
      className="mb-5 flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
    >
      {items.map((item) => (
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
