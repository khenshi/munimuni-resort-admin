"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  FormRow,
  Input,
  Select,
} from "@/components/ui";
import { guestDirectory } from "../data";

export function CommunicationsSection() {
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <Card title="Send Message">
          <FormRow label="Select Guest">
            <Select
              options={guestDirectory.map((g) => g.name)}
              placeholder="Choose guest"
            />
          </FormRow>
          <FormRow label="Email">
            <Input placeholder="Auto-filled from guest profile" />
          </FormRow>
          <FormRow label="Subject">
            <Input placeholder="Message subject" />
          </FormRow>
          <FormRow label="Message">
            <textarea
              style={{
                width: "100%",
                padding: "9px 12px",
                border: "1px solid #e5e5e5",
                borderRadius: 7,
                fontSize: 13.5,
                fontFamily: "var(--font-body)",
                resize: "vertical",
                minHeight: 100,
              }}
              placeholder="Type your message..."
            />
          </FormRow>
          <Btn>Send Message</Btn>
        </Card>
        <Card title="Communication History">
          <Table
            headers={["Guest", "Date", "Type", "Status"]}
            rows={[
              [
                "Maria Santos",
                "Aug 2",
                "Booking Confirmation",
                <StatusBadge status="Completed" />,
              ],

              [
                "James Reyes",
                "Aug 2",
                "Check-in Reminder",
                <StatusBadge status="Completed" />,
              ],

              [
                "Carlos Cruz",
                "Aug 1",
                "Payment Reminder",
                <StatusBadge status="Pending" />,
              ],

              [
                "Patrick Tan",
                "Aug 1",
                "Booking Confirmation",
                <StatusBadge status="Completed" />,
              ],
            ]}
          />
        </Card>
      </div>
    </>
  );
}
