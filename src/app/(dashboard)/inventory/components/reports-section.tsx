"use client";

import { Btn, Table, Card, SectionDivider, FormRow } from "@/components/ui";

export function ReportsSection() {
  return (
    <Card title="Inventory Reports">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div>
          <SectionDivider label="Inventory Summary" />
          <Table
            headers={["Metric", "Value"]}
            rows={[
              ["Total Items", "58"],
              ["Total Inventory Value", "₱142,800"],
              ["Low Stock Items", "4"],
              ["Out of Stock Items", "1"],
            ]}
          />

          <div style={{ marginTop: 24 }}>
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
            <Btn>Generate Report</Btn>
          </div>
        </div>
        <div>
          <SectionDivider label="Consumption Report" />
          <Table
            headers={["Item", "Used This Month"]}
            rows={[
              ["Bed Linens (King)", "18 sets"],
              ["Shampoo Sachets", "455 pcs"],
              ["Mineral Water", "42 cases"],
              ["Toilet Paper", "260 rolls"],
              ["Garbage Bags", "72 pcs"],
            ]}
          />
        </div>
      </div>
    </Card>
  );
}
