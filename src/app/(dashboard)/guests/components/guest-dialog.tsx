import { Button, Dialog, Field, Input, Select } from "@/components/ui";

export type GuestAction = "walk-in" | "guest";

export function GuestDialog({
  action,
  onClose,
}: {
  action: GuestAction;
  onClose: () => void;
}) {
  const isWalkIn = action === "walk-in";
  return (
    <Dialog
      title={isWalkIn ? "Register walk-in" : "Add guest"}
      onClose={onClose}
    >
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Enter guest details to preview this workflow. Nothing is stored.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Full name" required>
          <Input placeholder="Enter full name" autoComplete="name" />
        </Field>
        <Field label="Contact number" required>
          <Input
            type="tel"
            placeholder="Enter contact number"
            autoComplete="tel"
          />
        </Field>
        {isWalkIn ? (
          <>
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
          <Field label="Email address">
            <Input
              type="email"
              placeholder="Enter email address"
              autoComplete="email"
            />
          </Field>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Guest service integration is required to continue.
          </span>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled>
              {isWalkIn ? "Register walk-in" : "Create guest profile"}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
