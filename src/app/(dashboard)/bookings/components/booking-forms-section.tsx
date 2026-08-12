import { Btn, Table, Card, SectionDivider, ActionBtn } from "@/components/ui";

export function BookingFormsSection() {
  return (
    <Card title="Booking Forms">
      <div className="[padding:20px_0] text-center text-muted-foreground">
        <p className="[font-size:16px] [margin-bottom:16px]">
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
            <div className="flex [gap:10px]">
              <ActionBtn label="Get Link" />
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" tone="destructive" />
            </div>,
          ],

          [
            "Day Tour Form",
            "Day Area",
            "Breakfast",
            "Redirect",
            <div className="flex [gap:10px]">
              <ActionBtn label="Get Link" />
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" tone="destructive" />
            </div>,
          ],
        ]}
      />
    </Card>
  );
}
