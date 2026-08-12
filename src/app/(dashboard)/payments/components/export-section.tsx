"use client";

import {
  Btn,
  Card,
  SectionDivider,
  FormRow,
  Input,
  Select,
} from "@/components/ui";

export function ExportSection() {
  return (
    <Card title="Generate & Export Reports">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div>
          <FormRow label="Report Type">
            <Select
              options={[
                "Revenue Report",
                "Payment Report",
                "Occupancy Report",
                "Booking Report",
                "Extras Revenue Report",
                "Equipment Rental Revenue Report",
                "Guest Statistics",
              ]}
            />
          </FormRow>
          <FormRow label="Date Range">
            <Select
              options={[
                "Daily",
                "Weekly",
                "Monthly",
                "Yearly",
                "Custom Date Range",
              ]}
            />
          </FormRow>
          <FormRow label="Accommodation Filter">
            <Select
              options={[
                "All Accommodations",
                "Cottages",
                "Beach Villas",
                "Deluxe Rooms",
                "Glamping Tents",
              ]}
            />
          </FormRow>
          <FormRow label="Payment Method">
            <Select
              options={["All Methods", "GCash", "BPI", "Cash", "Other"]}
            />
          </FormRow>
          <FormRow label="Export Format">
            <div style={{ display: "flex", gap: 10 }}>
              {["PDF", "Excel", "CSV"].map((f) => (
                <label
                  key={f}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 13.5,
                    cursor: "pointer",
                  }}
                >
                  <input type="radio" name="format" value={f} /> {f}
                </label>
              ))}
            </div>
          </FormRow>
        </div>
        <div>
          <SectionDivider label="Email Report (Optional)" />

          <FormRow label="Recipient Email">
            <Input type="email" placeholder="admin@majikbeds.com" />
          </FormRow>
          <FormRow label="Subject">
            <Input placeholder="Monthly Revenue Report — August 2024" />
          </FormRow>
          <FormRow label="Schedule">
            <Select
              options={["One-time (now)", "Daily", "Weekly", "Monthly"]}
            />
          </FormRow>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginTop: 8,
        }}
      >
        <Btn>Generate Report</Btn>
      </div>
    </Card>
  );
}
