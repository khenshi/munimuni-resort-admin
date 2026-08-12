import { Btn, Table, Card, SectionDivider, FormRow } from "@/components/ui";

export function ReportsSection() {
  return (
    <Card title="Inventory Reports">
      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px]">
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

          <div className="[margin-top:24px]">
            <FormRow label="Export Format">
              <div className="flex [gap:10px]">
                {["PDF", "Excel", "CSV"].map((f) => (
                  <label
                    key={f}
                    className="flex items-center [gap:6px] [font-size:13.5px] cursor-pointer"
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
