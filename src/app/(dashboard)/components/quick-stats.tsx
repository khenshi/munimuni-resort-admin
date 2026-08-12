import { StatCard } from "@/components/ui";

interface QuickStatsProps {
  go: (page: string) => void;
}

export function QuickStats({ go }: QuickStatsProps) {
  return (
    <div className="grid [grid-template-columns:repeat(auto-fit,_minmax(160px,_1fr))] [gap:12px] [margin-bottom:22px]">
      <StatCard
        label="New bookings"
        value="7"
        sub="This week"
        accent
        onClick={() => go("bookings")}
      />

      <StatCard
        label="Revenue (month)"
        value="₱284,500"
        sub="Aug 2024"
        onClick={() => go("payments")}
      />

      <StatCard label="Occupancy" value="73%" sub="8 of 11 units" />

      <StatCard label="Check-ins today" value="3" sub="2 remaining" />

      <StatCard label="Check-outs today" value="2" sub="1 completed" />
    </div>
  );
}
