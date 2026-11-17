import type { ReactNode } from "react";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-muted-foreground/10 motion-reduce:animate-none ${className}`}
    />
  );
}

function MetricSkeleton() {
  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <SkeletonBlock className="h-3 w-28 max-w-full" />
      <SkeletonBlock className="h-7 w-36 max-w-full" />
    </div>
  );
}

function PanelSkeleton({ children }: { children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface p-5">
      <SkeletonBlock className="mb-6 h-4 w-36" />
      {children}
    </div>
  );
}

export function ReportSkeleton({ sales = false }: { sales?: boolean }) {
  return (
    <div role="status" aria-busy="true" className="space-y-4">
      <span className="sr-only">
        {sales ? "Loading sales summary…" : "Loading collections…"}
      </span>
      {sales ? (
        <>
          <SkeletonBlock className="h-5 w-2/3" />
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
            <MetricSkeleton />
            <MetricSkeleton />
          </div>
          <SkeletonBlock className="h-4 w-48" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <MetricSkeleton key={index} />
            ))}
          </div>
          <div className="space-y-3 border-t border-border pt-5">
            <SkeletonBlock className="h-4 w-44" />
            <div className="grid gap-3 sm:grid-cols-2">
              <MetricSkeleton />
              <MetricSkeleton />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <MetricSkeleton key={index} />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5">
            <SkeletonBlock className="h-10 w-52 max-w-full" />
            <SkeletonBlock className="h-10 w-32" />
          </div>
          <div className="grid min-w-0 items-start gap-4 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <PanelSkeleton>
              <SkeletonBlock className="h-60 w-full" />
            </PanelSkeleton>
            <div className="grid min-w-0 gap-4 lg:grid-cols-2 2xl:grid-cols-1">
              {[0, 1].map((index) => (
                <PanelSkeleton key={index}>
                  <SkeletonBlock className="h-24 w-full" />
                </PanelSkeleton>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
