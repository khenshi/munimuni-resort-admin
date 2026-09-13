import Link from "next/link";
import { Home, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <section className="w-full max-w-xl rounded-xl border border-border bg-surface px-6 py-12 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:px-10">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <SearchX aria-hidden="true" size={23} strokeWidth={1.8} />
        </div>
        <p className="mt-5 font-accent text-sm font-semibold tracking-[0.12em] text-primary uppercase">
          Error 404
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.025em]">
          Page not found
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-foreground-muted">
          The page you requested does not exist or may have moved. Return to the
          dashboard to continue managing the resort.
        </p>
        <div className="mt-7 flex justify-center">
          <Link
            href="/dashboard"
            style={{ color: "#ffffff" }}
            className="inline-flex items-center gap-2 rounded-[9px] border border-primary bg-primary px-4 py-2 text-[13.5px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-[background,border-color,box-shadow] duration-150 hover:border-primary-hover hover:bg-primary-hover focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            <Home aria-hidden="true" size={16} className="text-white" />
            <span className="text-white">Back to dashboard</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
