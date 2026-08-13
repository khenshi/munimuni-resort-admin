import { Button, Dialog, Field, Input, Select } from "@/components/ui";

export function AddReservationDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Add reservation" onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Enter the planned reservation details. Nothing is stored until booking
        integration is available.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Guest name" required>
          <Input placeholder="Enter guest name" autoComplete="off" />
        </Field>
        <Field label="Booking type" required>
          <Select
            options={["Day tour", "Overnight"]}
            placeholder="Select booking type"
            defaultValue=""
          />
        </Field>
        <Field label="Check-in date" required>
          <Input type="date" />
        </Field>
        <Field label="Check-out date" required>
          <Input type="date" />
        </Field>
        <Field label="Accommodation">
          <Input placeholder="Select after catalog integration" disabled />
        </Field>
        <Field label="Package">
          <Input placeholder="Select after package integration" disabled />
        </Field>
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Booking service integration is required to continue.
          </span>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled>Create reservation</Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
