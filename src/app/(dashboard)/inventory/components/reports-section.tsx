import { Button, Table, Card, Field } from "@/components/ui";

export function ReportsSection() {
  return (
    <Card title="Inventory Reports">
      <div className="grid grid-cols-2 gap-5">
        <div>
          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Inventory Summary
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Table
            headers={["Metric", "Value"]}
            rows={[
              ["Total Items", "58"],
              ["Total Inventory Value", "₱142,800"],
              ["Low Stock Items", "4"],
              ["Out of Stock Items", "1"],
            ]}
          />

          <div className="mt-6">
            <Field label="Export Format">
              <div className="flex gap-2.5">
                {["PDF", "Excel", "CSV"].map((f) => (
                  <label
                    key={f}
                    className="flex items-center gap-1.5 text-[13.5px] cursor-pointer"
                  >
                    <input type="radio" name="format" value={f} /> {f}
                  </label>
                ))}
              </div>
            </Field>
            <Button>Generate Report</Button>
          </div>
        </div>
        <div>
          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Consumption Report
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>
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
