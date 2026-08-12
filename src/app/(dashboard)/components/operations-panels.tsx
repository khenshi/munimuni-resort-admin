import { Btn, Table, StatusBadge, Card, DataText } from "@/components/ui";
import { recentBookings, todaySchedule } from "../dashboard-data";

interface OperationsPanelsProps {
  go: (page: string) => void;
}

export function OperationsPanels({ go }: OperationsPanelsProps) {
  return (
    <div className="grid [grid-template-columns:minmax(0,_1.05fr)_minmax(0,_0.95fr)] [gap:16px] [margin-bottom:16px]">
      <Card
        title="Recent bookings"
        action={
          <Btn size="sm" variant="ghost" onClick={() => go("bookings")}>
            View all →
          </Btn>
        }
      >
        <Table
          headers={["Booking", "Guest", "Date", "Payment", "Unit"]}
          rows={recentBookings.map((r) => [
            <DataText key={r[0]}>{r[0]}</DataText>,
            r[1],
            r[2],
            <StatusBadge key={`${r[0]}-s`} status={r[3]} />,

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
              <span className="mm-data [font-size:11.5px] text-muted-foreground [min-width:68px] font-medium">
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
                <p className="[margin:0px] [font-size:13.5px] font-semibold text-foreground [letter-spacing:-0.01em]">
                  {s.guest}
                </p>
                <p className="[margin:0px] [font-size:12px] text-muted-foreground font-medium">
                  {s.accommodation} · {s.activity}
                </p>
              </div>
              <StatusBadge status={s.status} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
