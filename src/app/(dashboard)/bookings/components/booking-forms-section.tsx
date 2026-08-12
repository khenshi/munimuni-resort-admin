import { Button, Table, Card } from "@/components/ui";

export function BookingFormsSection() {
  return (
    <Card title="Booking Forms">
      <div className="py-5 text-center text-muted-foreground">
        <p className="text-base mb-4">
          Manage embeddable booking forms for your website
        </p>
        <Button>+ Create New Form</Button>
      </div>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Existing Forms
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Table
        headers={["Form Name", "Accommodations", "Extras", "Type", "Actions"]}
        rows={[
          [
            "Main Resort Booking",
            "All Units",
            "All Extras",
            "Embeddable",
            <div className="flex gap-2.5">
              <Button variant="link">Get Link</Button>
              <Button variant="link">Edit</Button>
              <Button variant="link" className="text-destructive">
                Delete
              </Button>
            </div>,
          ],

          [
            "Day Tour Form",
            "Day Area",
            "Breakfast",
            "Redirect",
            <div className="flex gap-2.5">
              <Button variant="link">Get Link</Button>
              <Button variant="link">Edit</Button>
              <Button variant="link" className="text-destructive">
                Delete
              </Button>
            </div>,
          ],
        ]}
      />
    </Card>
  );
}
