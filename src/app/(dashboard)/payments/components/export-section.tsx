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
      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px]">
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
      <div className="flex justify-end [margin-top:8px]">
        <Btn>Generate Report</Btn>
      </div>
    </Card>
  );
}
