"use client";

import { useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";

export interface PlannedField {
  label: string;
  type?: "text" | "email" | "tel" | "date" | "time";
  placeholder?: string;
  options?: string[];
}

export interface PlannedAction {
  label: string;
  submitLabel: string;
  fields: PlannedField[];
}

interface PlannedActionsProps {
  actions: PlannedAction[];
}

export function PlannedActions({ actions }: PlannedActionsProps) {
  const [activeAction, setActiveAction] = useState<PlannedAction | null>(null);

  return (
    <>
      {actions.map((action, index) => (
        <Button
          key={action.label}
          variant={index === actions.length - 1 ? "primary" : "secondary"}
          onClick={() => setActiveAction(action)}
        >
          {action.label}
        </Button>
      ))}

      {activeAction && (
        <Dialog
          title={activeAction.label}
          onClose={() => setActiveAction(null)}
        >
          <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
            Preview this planned workflow. Entries are temporary and are not
            stored.
          </p>

          <form
            onSubmit={(event) => event.preventDefault()}
            className="grid gap-4 sm:grid-cols-2"
          >
            {activeAction.fields.map((field) => (
              <Field key={field.label} label={field.label} required>
                {field.options ? (
                  <Select
                    name={field.label}
                    options={field.options}
                    placeholder="Select an option"
                    defaultValue=""
                  />
                ) : (
                  <Input
                    name={field.label}
                    type={field.type}
                    placeholder={field.placeholder}
                    autoComplete="off"
                  />
                )}
              </Field>
            ))}

            <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-muted-foreground">
                Service integration is required to continue.
              </span>
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setActiveAction(null)}
                >
                  Cancel
                </Button>
                <Button disabled>{activeAction.submitLabel}</Button>
              </div>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
