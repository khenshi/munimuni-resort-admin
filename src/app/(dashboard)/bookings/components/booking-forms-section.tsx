"use client";

import { Btn, Table, Card, SectionDivider, ActionBtn } from "@/components/ui";

export function BookingFormsSection() {
  return (
    <Card title="Booking Forms">
      <div style={{ padding: "20px 0", textAlign: "center", color: "#737373" }}>
        <p style={{ fontSize: 16, marginBottom: 16 }}>
          Manage embeddable booking forms for your website
        </p>
        <Btn>+ Create New Form</Btn>
      </div>
      <SectionDivider label="Existing Forms" />
      <Table
        headers={["Form Name", "Accommodations", "Extras", "Type", "Actions"]}
        rows={[
          [
            "Main Resort Booking",
            "All Units",
            "All Extras",
            "Embeddable",
            <div style={{ display: "flex", gap: 10 }}>
              <ActionBtn label="Get Link" />
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" color="#b91c1c" />
            </div>,
          ],

          [
            "Day Tour Form",
            "Day Area",
            "Breakfast",
            "Redirect",
            <div style={{ display: "flex", gap: 10 }}>
              <ActionBtn label="Get Link" />
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" color="#b91c1c" />
            </div>,
          ],
        ]}
      />
    </Card>
  );
}
