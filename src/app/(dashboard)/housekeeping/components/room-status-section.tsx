import { Table, Badge, Card, Button } from "@/components/ui";
import { roomStatusList } from "../data";
import { statusTone } from "../status";

export function RoomStatusSection() {
  return (
    <Card title="Accommodation List">
      <Table
        headers={[
          "Accommodation",
          "Current Guest",
          "Booking ID",
          "Status",
          "Last Cleaned",
          "Next Check-in",
          "Actions",
        ]}
        rows={roomStatusList.map((r) => [
          <span className="font-medium">{r.accommodation}</span>,
          r.guest,
          <span className="font-mono text-[11px]">{r.bookingId}</span>,
          <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
          r.lastCleaned,
          r.nextCheckin,
          <div className="flex gap-1.5">
            <Button variant="link">View Details</Button>
            <Button variant="link" className="text-muted-foreground">
              Update Status
            </Button>
          </div>,
        ])}
      />

      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Cleaning History
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Table
        headers={[
          "Accommodation",
          "Staff",
          "Cleaning Date",
          "Task Type",
          "Status",
        ]}
        rows={[
          [
            "Cottage A-1",
            "Rosa Dela Cruz",
            "Aug 2, 2024",
            "Stayover Cleaning",
            <Badge tone={statusTone("Completed")}>Completed</Badge>,
          ],

          [
            "Glamping Tent 1",
            "Ana Reyes",
            "Aug 2, 2024",
            "Check-out Cleaning",
            <Badge tone={statusTone("Completed")}>Completed</Badge>,
          ],

          [
            "Deluxe Room 3",
            "Jose Bautista",
            "Aug 1, 2024",
            "Deep Cleaning",
            <Badge tone={statusTone("Completed")}>Completed</Badge>,
          ],
        ]}
      />
    </Card>
  );
}
