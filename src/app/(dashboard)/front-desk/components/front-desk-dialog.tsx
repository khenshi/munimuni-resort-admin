import { Button, Dialog, Field, Input, Select } from "@/components/ui";

export type FrontDeskAction = "walk-in" | "check-in" | "check-out";

const titles: Record<FrontDeskAction, string> = {
  "walk-in": "Register walk-in",
  "check-in": "New check-in",
  "check-out": "New check-out",
};

export function FrontDeskDialog({
  action,
  onClose,
}: {
  action: FrontDeskAction;
  onClose: () => void;
}) {
  const isWalkIn = action === "walk-in";
  const isCheckIn = action === "check-in";

  return (
    <Dialog title={titles[action]} onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Preview this front desk workflow. Entries are not stored.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        {isWalkIn ? (
          <>
            <Field label="Guest name" required>
              <Input placeholder="Enter full name" autoComplete="name" />
            </Field>
            <Field label="Contact number" required>
              <Input
                type="tel"
                placeholder="Enter contact number"
                autoComplete="tel"
              />
            </Field>
            <Field label="Visit type" required>
              <Select
                options={["Day tour", "Overnight"]}
                placeholder="Select visit type"
                defaultValue=""
              />
            </Field>
            <Field label="Arrival date" required>
              <Input type="date" />
            </Field>
          </>
        ) : (
          <>
            <Field label="Booking reference" required>
              <Input placeholder="Enter booking reference" />
            </Field>
            <Field
              label={isCheckIn ? "Arrival time" : "Departure time"}
              required
            >
              <Input type="time" />
            </Field>
            {isCheckIn ? (
              <>
                <Field label="Registration status" required>
                  <Select
                    options={["Pending", "Completed"]}
                    placeholder="Select status"
                    defaultValue=""
                  />
                </Field>
                <Field label="Waiver status" required>
                  <Select
                    options={["Pending", "Signed"]}
                    placeholder="Select status"
                    defaultValue=""
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label="Balance settlement" required>
                  <Select
                    options={["Cash", "GCash", "Bank transfer"]}
                    placeholder="Select method"
                    defaultValue=""
                  />
                </Field>
                <Field label="Material inspection" required>
                  <Select
                    options={["Pending", "Completed"]}
                    placeholder="Select status"
                    defaultValue=""
                  />
                </Field>
              </>
            )}
          </>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Front desk integration is required to continue.
          </span>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled>
              {isWalkIn
                ? "Register walk-in"
                : `Complete ${isCheckIn ? "check-in" : "check-out"}`}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
