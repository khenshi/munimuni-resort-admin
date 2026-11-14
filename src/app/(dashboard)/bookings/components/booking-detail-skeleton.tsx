import { Card } from "@/components/ui";

function Placeholder({ className = "" }: { className?: string }) {
  return <div className={`rounded-md bg-border-soft ${className}`} />;
}

function DetailCard({ rows = 4 }: { rows?: number }) {
  return (
    <Card>
      <Placeholder className="mb-5 h-4 w-28" />
      <div className="grid grid-cols-2 gap-5">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index}>
            <Placeholder className="mb-2 h-3 w-16" />
            <Placeholder className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function BookingDetailSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading booking…</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="w-full max-w-md">
            <Placeholder className="h-7 w-4/5" />
            <div className="mt-2 flex gap-2">
              <Placeholder className="h-5 w-24" />
              <Placeholder className="h-5 w-20 rounded-full" />
            </div>
          </div>
          <Placeholder className="h-8 w-28" />
        </div>
        <Card
          className="mb-6"
          bodyClassName="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>
              <Placeholder className="mb-2 h-3 w-20" />
              <Placeholder className="h-5 w-3/4" />
              <Placeholder className="mt-2 h-3 w-1/2" />
            </div>
          ))}
        </Card>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Placeholder className="h-10 w-80 max-w-full" />
          <div className="flex gap-2">
            <Placeholder className="h-8 w-32" />
            <Placeholder className="h-8 w-24" />
          </div>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(360px,0.9fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <DetailCard rows={6} />
            <DetailCard />
          </div>
          <div className="order-first flex min-w-0 flex-col gap-4 lg:order-last">
            <Card>
              <Placeholder className="h-4 w-28" />
              <Placeholder className="mt-2 h-3 w-4/5" />
              <Placeholder className="mt-5 h-44 w-full" />
            </Card>
            <DetailCard rows={2} />
          </div>
        </div>
      </div>
    </div>
  );
}
