import { Btn, Table, StatusBadge, Card, DataText } from "@/components/ui";
import { recentBookings, todaySchedule } from "../dashboard-data";

interface OperationsPanelsProps {
  go: (page: string) => void;
}

export function OperationsPanels({ go }: OperationsPanelsProps) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 0.95fr)",
        gap: 16,
        marginBottom: 16,
      }}
    >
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
        <div style={{ display: "flex", flexDirection: "column" }}>
          {todaySchedule.map((s, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "11px 2px",
                borderBottom:
                  i < todaySchedule.length - 1 ? "1px solid #f0f0f0" : "none",
              }}
            >
              <span
                className="mm-data"
                style={{
                  fontSize: 11.5,
                  color: "#737373",
                  minWidth: 68,
                  fontWeight: 500,
                }}
              >
                {s.time}
              </span>
              <div
                style={{
                  width: 3,
                  height: 28,
                  borderRadius: 2,
                  background: s.activity.includes("Check-in")
                    ? "#1470af"
                    : s.activity.includes("Check-out")
                      ? "#0a0a0a"
                      : "#a3a3a3",
                  flexShrink: 0,
                }}
              />

              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: 13.5,
                    fontWeight: 600,
                    color: "#0a0a0a",
                    letterSpacing: "-0.01em",
                  }}
                >
                  {s.guest}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color: "#737373",
                    fontWeight: 500,
                  }}
                >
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
