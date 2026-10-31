import Link from "next/link";

export function HousekeepingSectionNav({
  active,
}: {
  active: "tasks" | "configuration";
}) {
  const items = [
    { key: "tasks", label: "Tasks", href: "/housekeeping" },
    {
      key: "configuration",
      label: "Configuration",
      href: "/housekeeping/configuration",
    },
  ] as const;

  return (
    <nav
      aria-label="Housekeeping sections"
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
