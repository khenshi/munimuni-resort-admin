import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Table, Badge, Card } from "@/components/ui";
import { bookingTrendData, accommodationStatus } from "../dashboard-data";
import { statusTone } from "../status";

interface TrendsAndUnitsProps {
  trendFilter: string;
  setTrendFilter: (value: string) => void;
}

export function TrendsAndUnits({
  trendFilter,
  setTrendFilter,
}: TrendsAndUnitsProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 mb-4">
      <Card
        title="Booking trends"
        action={
          <div className="flex gap-1">
            {["Daily", "Weekly", "Monthly"].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setTrendFilter(f)}
                style={{
                  fontSize: 11.5,
                  padding: "4px 10px",
                  borderRadius: 7,
                  border: "1px solid var(--color-border)",
                  background:
                    trendFilter === f
                      ? "var(--color-foreground)"
                      : "transparent",
                  color:
                    trendFilter === f
                      ? "var(--color-surface)"
                      : "var(--color-muted-foreground)",
                  cursor: "pointer",
                  fontFamily: "Figtree, system-ui, sans-serif",
                  fontWeight: 600,
                }}
              >
                {f}
              </button>
            ))}
          </div>
        }
      >
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart
            data={bookingTrendData}
            margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
          >
            <defs>
              <linearGradient id="bkGrad" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-primary)"
                  stopOpacity={0.18}
                />

                <stop
                  offset="95%"
                  stopColor="var(--color-primary)"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--color-border-soft)"
            />

            <XAxis
              dataKey="day"
              tick={{
                fontSize: 11,
                fill: "var(--color-muted-foreground)",
                fontFamily: "Figtree, sans-serif",
              }}
              axisLine={false}
              tickLine={false}
            />

            <YAxis
              tick={{
                fontSize: 11,
                fill: "var(--color-muted-foreground)",
                fontFamily: "Figtree, sans-serif",
              }}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              contentStyle={{
                fontFamily: "Figtree, sans-serif",
                fontSize: 12,
                border: "1px solid var(--color-border)",
                borderRadius: 9,
                boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
              }}
            />

            <Area
              type="monotone"
              dataKey="bookings"
              stroke="var(--color-primary)"
              strokeWidth={2}
              fill="url(#bkGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      <Card title="Accommodation status">
        <Table
          headers={["Unit", "Type", "Status", "Guest", "Checkout"]}
          rows={accommodationStatus.map((r) => [
            r[0],
            r[1],
            <Badge key={r[0]} tone={statusTone(r[2])}>
              {r[2]}
            </Badge>,
            r[3],
            r[4],
          ])}
        />
      </Card>
    </div>
  );
}
