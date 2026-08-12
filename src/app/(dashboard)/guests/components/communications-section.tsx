import {
  Button,
  Table,
  Badge,
  Card,
  Field,
  Input,
  Select,
} from "@/components/ui";
import { guestDirectory } from "../data";
import { statusTone } from "../status";

export function CommunicationsSection() {
  return (
    <>
      <div className="grid grid-cols-2 gap-5">
        <Card title="Send Message">
          <Field label="Select Guest">
            <Select
              options={guestDirectory.map((g) => g.name)}
              placeholder="Choose guest"
            />
          </Field>
          <Field label="Email">
            <Input placeholder="Auto-filled from guest profile" />
          </Field>
          <Field label="Subject">
            <Input placeholder="Message subject" />
          </Field>
          <Field label="Message">
            <textarea
              className="w-full px-3 py-2.25 border border-border rounded-[7px] text-[13.5px] font-body resize-y min-h-25"
              placeholder="Type your message..."
            />
          </Field>
          <Button>Send Message</Button>
        </Card>
        <Card title="Communication History">
          <Table
            headers={["Guest", "Date", "Type", "Status"]}
            rows={[
              [
                "Maria Santos",
                "Aug 2",
                "Booking Confirmation",
                <Badge tone={statusTone("Completed")}>Completed</Badge>,
              ],

              [
                "James Reyes",
                "Aug 2",
                "Check-in Reminder",
                <Badge tone={statusTone("Completed")}>Completed</Badge>,
              ],

              [
                "Carlos Cruz",
                "Aug 1",
                "Payment Reminder",
                <Badge tone={statusTone("Pending")}>Pending</Badge>,
              ],

              [
                "Patrick Tan",
                "Aug 1",
                "Booking Confirmation",
                <Badge tone={statusTone("Completed")}>Completed</Badge>,
              ],
            ]}
          />
        </Card>
      </div>
    </>
  );
}
