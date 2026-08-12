import { Button, Table, Badge, Card } from "@/components/ui";
import { recentBookings, todaySchedule } from "../dashboard-data";
import { statusTone } from "../status";

interface OperationsPanelsProps {
  go: (page: string) => void;
}

export function OperationsPanels({ go }: OperationsPanelsProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-4 mb-4">
      <Card
        title="Recent bookings"
        action={
          <Button size="sm" variant="ghost" onClick={() => go("bookings")}>
            View all →
          </Button>
        }
      >
        <Table
          headers={["Booking", "Guest", "Date", "Payment", "Unit"]}
          rows={recentBookings.map((r) => [
            <span
              key={r[0]}
              className="whitespace-nowrap font-mono text-xs font-medium text-foreground-soft"
            >
              {r[0]}
            </span>,
            r[1],
            r[2],
            <Badge key={`${r[0]}-s`} tone={statusTone(r[3])}>
              {r[3]}
            </Badge>,

            r[4],
          ])}
        />
      </Card>

      <Card title="Today's schedule">
        <div className="flex flex-col">
          {todaySchedule.map((s, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "11px 2px",
                borderBottom:
                  i < todaySchedule.length - 1
                    ? "1px solid var(--color-border-soft)"
                    : "none",
              }}
            >
              <span className="mm-data text-[11.5px] text-muted-foreground min-w-17 font-medium">
                {s.time}
              </span>
              <div
                style={{
                  width: 3,
                  height: 28,
                  borderRadius: 2,
                  background: s.activity.includes("Check-in")
                    ? "var(--color-primary)"
                    : s.activity.includes("Check-out")
                      ? "var(--color-foreground)"
                      : "var(--color-neutral-400)",
                  flexShrink: 0,
                }}
              />

              <div className="flex-1 min-w-0">
                <p className="m-0 text-[13.5px] font-semibold text-foreground tracking-[-0.01em]">
                  {s.guest}
                </p>
                <p className="m-0 text-xs text-muted-foreground font-medium">
                  {s.accommodation} · {s.activity}
                </p>
              </div>
              <Badge tone={statusTone(s.status)}>{s.status}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
