import { Info } from "lucide-react";

export function ReportMetric({
  label,
  value,
  help,
  detail,
  primary = false,
}: {
  label: string;
  value: string;
  help: string;
  detail?: string;
  primary?: boolean;
}) {
  return (
    <div
      className={`min-w-0 rounded-xl border px-4 py-4 sm:px-5 ${primary ? "border-primary/20 bg-primary-soft" : "border-border bg-surface"}`}
    >
      <div className="relative flex items-center gap-1.5">
        <p
          className={`text-xs font-semibold ${primary ? "text-primary" : "text-muted-foreground"}`}
        >
          {label}
        </p>
        <span className="group inline-flex">
          <button
            type="button"
            aria-label={`About ${label}: ${help}`}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Info size={14} aria-hidden="true" />
          </button>
          <span
            role="tooltip"
            className="pointer-events-none absolute top-full left-0 z-20 mt-1 hidden w-64 max-w-full rounded-lg border border-border bg-surface p-2 text-xs font-normal text-foreground shadow-md group-focus-within:block group-hover:block"
          >
            {help}
          </span>
        </span>
      </div>
      <p
        className={`mt-2 break-words font-semibold tracking-tight tabular-nums ${primary ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"}`}
      >
        {value}
      </p>
      {detail && <p className="mt-2 text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}
