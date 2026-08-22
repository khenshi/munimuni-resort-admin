import Image from "next/image";
import Link from "next/link";

export default function CatalogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-300 items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/catalog"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            <Image
              src="/logo.png"
              alt="Muni-Muni Beach Resort"
              width={44}
              height={44}
              className="size-11 rounded-full border border-border object-cover"
            />
            <span>
              <span className="block text-sm font-bold">Muni-Muni</span>
              <span className="block text-xs text-muted-foreground">
                Beach Resort
              </span>
            </span>
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            Staff sign in
          </Link>
        </div>
      </header>
      {children}
    </div>
  );
}
