import { Button, Dialog, Field, Input, Select } from "@/components/ui";

export type PaymentAction = "refund" | "report" | "export" | "payment";
const titles: Record<PaymentAction, string> = {
  refund: "Issue refund",
  report: "Generate report",
  export: "Export reports",
  payment: "Record payment",
};

export function PaymentDialog({
  action,
  onClose,
}: {
  action: PaymentAction;
  onClose: () => void;
}) {
  return (
    <Dialog title={titles[action]} onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Preview this financial workflow. Values are not stored or processed.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        {action === "payment" && (
          <>
            <Field label="Booking reference" required>
              <Input placeholder="Enter booking reference" />
            </Field>
            <Field label="Amount" required>
              <Input inputMode="decimal" placeholder="Enter amount" />
            </Field>
            <Field label="Payment method" required>
              <Select
                options={["Cash", "GCash", "Bank transfer"]}
                placeholder="Select method"
                defaultValue=""
              />
            </Field>
            <Field label="Provider reference">
              <Input placeholder="Enter reference, if applicable" />
            </Field>
          </>
        )}
        {action === "refund" && (
          <>
            <Field label="Payment reference" required>
              <Input placeholder="Enter payment reference" />
            </Field>
            <Field label="Refund amount" required>
              <Input inputMode="decimal" placeholder="Enter amount" />
            </Field>
            <Field label="Reason" required>
              <Input placeholder="Enter refund reason" />
            </Field>
          </>
        )}
        {action === "report" && (
          <>
            <Field label="Report type" required>
              <Select
                options={["Revenue", "Occupancy", "Collections"]}
                placeholder="Select report"
                defaultValue=""
              />
            </Field>
            <Field label="Start date" required>
              <Input type="date" />
            </Field>
            <Field label="End date" required>
              <Input type="date" />
            </Field>
          </>
        )}
        {action === "export" && (
          <>
            <Field label="Report" required>
              <Select
                options={["Revenue", "Occupancy", "Collections"]}
                placeholder="Select report"
                defaultValue=""
              />
            </Field>
            <Field label="Format" required>
              <Select
                options={["CSV", "PDF"]}
                placeholder="Select format"
                defaultValue=""
              />
            </Field>
          </>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Payment and reporting integration is required to continue.
          </span>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled>{titles[action]}</Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
