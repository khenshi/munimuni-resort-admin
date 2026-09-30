import Link from "next/link";

export function AccommodationSectionNav({
  active,
}: {
  active: "types" | "units" | "amenities";
}) {
  const items = [
    {
      key: "types",
      label: "Accommodation types",
      href: "/accommodations",
    },
    {
      key: "units",
      label: "Physical units",
      href: "/accommodations/units",
    },
    {
      key: "amenities",
      label: "Amenities",
      href: "/accommodations/amenities",
    },
  ] as const;

  return (
    <nav
      aria-label="Accommodation administration sections"
      className="mb-5 flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
    >
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={active === item.key ? "page" : undefined}
          className={`rounded-lg px-3.5 py-2 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            active === item.key
              ? "bg-surface text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
