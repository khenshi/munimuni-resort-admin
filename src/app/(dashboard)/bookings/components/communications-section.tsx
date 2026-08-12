import { Button, Table, Card } from "@/components/ui";

export function CommunicationsSection() {
  return (
    <>
      <div className="flex justify-end mb-4">
        <Button>+ Create Email Template</Button>
      </div>
      <Card title="Automated Communications">
        <Table
          headers={["Name", "Event", "Schedule", "Subject", "Actions"]}
          rows={[
            [
              "Booking Confirmation",
              "On booking confirmed",
              "Immediately",
              "Your reservation at Muni-Muni is confirmed!",
              <div className="flex gap-2.5">
                <Button variant="link">Edit</Button>
                <Button variant="link" className="text-destructive">
                  Delete
                </Button>
              </div>,
            ],

            [
              "Check-in Reminder",
              "On check-in",
              "1 day before",
              "Your stay begins tomorrow — here's what to expect",
              <div className="flex gap-2.5">
                <Button variant="link">Edit</Button>
                <Button variant="link" className="text-destructive">
                  Delete
                </Button>
              </div>,
            ],

            [
              "Payment Reminder",
              "On booking request",
              "3 days before",
              "Complete your payment to confirm your reservation",
              <div className="flex gap-2.5">
                <Button variant="link">Edit</Button>
                <Button variant="link" className="text-destructive">
                  Delete
                </Button>
              </div>,
            ],

            [
              "Check-out Reminder",
              "On checkout",
              "1 day before",
              "Tomorrow is check-out day — review your details",
              <div className="flex gap-2.5">
                <Button variant="link">Edit</Button>
                <Button variant="link" className="text-destructive">
                  Delete
                </Button>
              </div>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
