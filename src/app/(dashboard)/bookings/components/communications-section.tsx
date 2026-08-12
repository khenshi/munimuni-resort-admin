"use client";

import { Btn, Table, Card, ActionBtn } from "@/components/ui";

export function CommunicationsSection() {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 16,
        }}
      >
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
              <div style={{ display: "flex", gap: 10 }}>
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" color="#b91c1c" />
              </div>,
            ],

            [
              "Check-in Reminder",
              "On check-in",
              "1 day before",
              "Your stay begins tomorrow — here's what to expect",
              <div style={{ display: "flex", gap: 10 }}>
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" color="#b91c1c" />
              </div>,
            ],

            [
              "Payment Reminder",
              "On booking request",
              "3 days before",
              "Complete your payment to confirm your reservation",
              <div style={{ display: "flex", gap: 10 }}>
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" color="#b91c1c" />
              </div>,
            ],

            [
              "Check-out Reminder",
              "On checkout",
              "1 day before",
              "Tomorrow is check-out day — review your details",
              <div style={{ display: "flex", gap: 10 }}>
                <ActionBtn label="Edit" />
                <ActionBtn label="Delete" color="#b91c1c" />
              </div>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
