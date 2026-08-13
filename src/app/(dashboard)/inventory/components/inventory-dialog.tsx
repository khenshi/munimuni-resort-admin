import { Button, Dialog, Field, Input } from "@/components/ui";

export type InventoryAction = "out" | "in" | "add";
const titles: Record<InventoryAction, string> = {
  out: "Stock out",
  in: "Stock in",
  add: "Add item",
};

export function InventoryDialog({
  action,
  onClose,
}: {
  action: InventoryAction;
  onClose: () => void;
}) {
  return (
    <Dialog title={titles[action]} onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Preview this inventory workflow. No stock levels are changed.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        {action !== "add" ? (
          <>
            <Field label="Item" required>
              <Input placeholder="Search inventory item" />
            </Field>
            <Field label="Quantity" required>
              <Input inputMode="numeric" placeholder="Enter quantity" />
            </Field>
            <Field
              label={action === "in" ? "Storage location" : "Destination"}
              required
            >
              <Input
                placeholder={
                  action === "in"
                    ? "Enter stockroom location"
                    : "Enter room or department"
                }
              />
            </Field>
            {action === "in" ? (
              <Field label="Expiration date">
                <Input type="date" />
              </Field>
            ) : (
              <Field label="Requested by" required>
                <Input placeholder="Enter staff member" />
              </Field>
            )}
          </>
        ) : (
          <>
            <Field label="Item name" required>
              <Input placeholder="Enter item name" />
            </Field>
            <Field label="Category" required>
              <Input placeholder="Enter category" />
            </Field>
            <Field label="Unit of measure" required>
              <Input placeholder="Enter unit" />
            </Field>
            <Field label="Low-stock threshold">
              <Input inputMode="numeric" placeholder="Enter threshold" />
            </Field>
          </>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Inventory service integration is required to continue.
          </span>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled>
              {action === "add"
                ? "Add inventory item"
                : `Record stock ${action}`}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
