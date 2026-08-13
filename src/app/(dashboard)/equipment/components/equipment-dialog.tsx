import { Button, Dialog, Field, Input, Select } from "@/components/ui";

export type EquipmentAction = "add" | "return" | "rental";
const titles: Record<EquipmentAction, string> = {
  add: "Add equipment",
  return: "Return equipment",
  rental: "New rental",
};

export function EquipmentDialog({
  action,
  onClose,
}: {
  action: EquipmentAction;
  onClose: () => void;
}) {
  return (
    <Dialog title={titles[action]} onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Preview this equipment workflow. Entries are not stored.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        {action === "add" && (
          <>
            <Field label="Equipment name" required>
              <Input placeholder="Enter equipment name" />
            </Field>
            <Field label="Category" required>
              <Input placeholder="Enter category" />
            </Field>
            <Field label="Hourly fee" required>
              <Input inputMode="decimal" placeholder="Enter amount" />
            </Field>
            <Field label="Security deposit">
              <Input inputMode="decimal" placeholder="Enter amount" />
            </Field>
          </>
        )}
        {action === "return" && (
          <>
            <Field label="Rental reference" required>
              <Input placeholder="Enter rental reference" />
            </Field>
            <Field label="Return condition" required>
              <Select
                options={["Good", "Damage reported", "Maintenance required"]}
                placeholder="Select condition"
                defaultValue=""
              />
            </Field>
            <Field label="Return time" required>
              <Input type="time" />
            </Field>
          </>
        )}
        {action === "rental" && (
          <>
            <Field label="Equipment" required>
              <Input placeholder="Search equipment" />
            </Field>
            <Field label="Guest or booking reference" required>
              <Input placeholder="Enter reference" />
            </Field>
            <Field label="Rental duration" required>
              <Input inputMode="numeric" placeholder="Enter hours" />
            </Field>
            <Field label="Security deposit">
              <Input inputMode="decimal" placeholder="Enter amount" />
            </Field>
          </>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Equipment service integration is required to continue.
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
