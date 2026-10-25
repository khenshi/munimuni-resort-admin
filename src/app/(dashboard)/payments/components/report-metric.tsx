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
    <div className="min-w-0 rounded-xl border border-border bg-surface px-4 py-3">
      <div className="flex items-center gap-1.5">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className="group relative inline-flex">
          <button
            type="button"
            aria-label={`About ${label}: ${help}`}
            className="rounded text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Info size={13} />
          </button>
          <span
            role="tooltip"
            className="pointer-events-none absolute top-full left-1/2 z-20 mt-1 hidden w-36 -translate-x-1/2 rounded-lg border border-border bg-surface p-2 text-xs font-normal text-foreground shadow-md group-focus-within:block group-hover:block"
          >
            {help}
          </span>
        </span>
      </div>
      <p
        className={`mt-2 break-words font-semibold tracking-tight tabular-nums ${primary ? "text-2xl" : "text-lg sm:text-xl"}`}
      >
        {value}
      </p>
      {detail && <p className="mt-2 text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}
