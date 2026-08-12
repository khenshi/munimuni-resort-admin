import {
  Btn,
  Table,
  StatusBadge,
  Card,
  FormRow,
  Input,
  Select,
} from "@/components/ui";
import { guestDirectory } from "../data";

export function CommunicationsSection() {
  return (
    <>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px]">
        <Card title="Send Message">
          <FormRow label="Select Guest">
            <Select
              options={guestDirectory.map((g) => g.name)}
              placeholder="Choose guest"
            />
          </FormRow>
          <FormRow label="Email">
            <Input placeholder="Auto-filled from guest profile" />
          </FormRow>
          <FormRow label="Subject">
            <Input placeholder="Message subject" />
          </FormRow>
          <FormRow label="Message">
            <textarea
              className="w-full [padding:9px_12px] border border-border [border-radius:7px] [font-size:13.5px] font-body [resize:vertical] [min-height:100px]"
              placeholder="Type your message..."
            />
          </FormRow>
          <Btn>Send Message</Btn>
        </Card>
        <Card title="Communication History">
          <Table
            headers={["Guest", "Date", "Type", "Status"]}
            rows={[
              [
                "Maria Santos",
                "Aug 2",
                "Booking Confirmation",
                <StatusBadge status="Completed" />,
              ],

              [
                "James Reyes",
                "Aug 2",
                "Check-in Reminder",
                <StatusBadge status="Completed" />,
              ],

              [
                "Carlos Cruz",
                "Aug 1",
                "Payment Reminder",
                <StatusBadge status="Pending" />,
              ],

              [
                "Patrick Tan",
                "Aug 1",
                "Booking Confirmation",
                <StatusBadge status="Completed" />,
              ],
            ]}
          />
        </Card>
      </div>
    </>
  );
}
