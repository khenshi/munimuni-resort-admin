import { MetricCard } from "@/components/ui";

interface QuickStatsProps {
  go: (page: string) => void;
}

export function QuickStats({ go }: QuickStatsProps) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3 mb-[22px]">
      <MetricCard
        label="New bookings"
        value="7"
        description="This week"
        variant="accent"
        onClick={() => go("bookings")}
      />

      <MetricCard
        label="Revenue (month)"
        value="₱284,500"
        description="Aug 2024"
        onClick={() => go("payments")}
      />

      <MetricCard label="Occupancy" value="73%" description="8 of 11 units" />

      <MetricCard label="Check-ins today" value="3" description="2 remaining" />

      <MetricCard
        label="Check-outs today"
        value="2"
        description="1 completed"
      />
    </div>
  );
}
