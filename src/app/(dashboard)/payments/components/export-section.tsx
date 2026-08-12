import { Button, Card, Field, Input, Select } from "@/components/ui";

export function ExportSection() {
  return (
    <Card title="Generate & Export Reports">
      <div className="grid grid-cols-2 gap-5">
        <div>
          <Field label="Report Type">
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
          </Field>
          <Field label="Date Range">
            <Select
              options={[
                "Daily",
                "Weekly",
                "Monthly",
                "Yearly",
                "Custom Date Range",
              ]}
            />
          </Field>
          <Field label="Accommodation Filter">
            <Select
              options={[
                "All Accommodations",
                "Cottages",
                "Beach Villas",
                "Deluxe Rooms",
                "Glamping Tents",
              ]}
            />
          </Field>
          <Field label="Payment Method">
            <Select
              options={["All Methods", "GCash", "BPI", "Cash", "Other"]}
            />
          </Field>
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
        </div>
        <div>
          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Email Report (Optional)
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>

          <Field label="Recipient Email">
            <Input type="email" placeholder="admin@majikbeds.com" />
          </Field>
          <Field label="Subject">
            <Input placeholder="Monthly Revenue Report — August 2024" />
          </Field>
          <Field label="Schedule">
            <Select
              options={["One-time (now)", "Daily", "Weekly", "Monthly"]}
            />
          </Field>
        </div>
      </div>
      <div className="flex justify-end mt-2">
        <Button>Generate Report</Button>
      </div>
    </Card>
  );
}
