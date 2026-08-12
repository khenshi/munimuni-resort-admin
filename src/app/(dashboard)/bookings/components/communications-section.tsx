import { Btn, Table, Card, ActionBtn } from "@/components/ui";

export function CommunicationsSection() {
  return (
    <>
      <div className="flex justify-end [margin-bottom:16px]">
        <Btn>+ Create Email Template</Btn>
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
              <div className="flex [gap:10px]">
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" tone="destructive" />
              </div>,
            ],

            [
              "Check-in Reminder",
              "On check-in",
              "1 day before",
              "Your stay begins tomorrow — here's what to expect",
              <div className="flex [gap:10px]">
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" tone="destructive" />
              </div>,
            ],

            [
              "Payment Reminder",
              "On booking request",
              "3 days before",
              "Complete your payment to confirm your reservation",
              <div className="flex [gap:10px]">
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" tone="destructive" />
              </div>,
            ],

            [
              "Check-out Reminder",
              "On checkout",
              "1 day before",
              "Tomorrow is check-out day — review your details",
              <div className="flex [gap:10px]">
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" tone="destructive" />
              </div>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
