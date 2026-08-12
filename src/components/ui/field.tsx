import type { ReactNode } from "react";

interface FieldProps {
  label: string;
  children: ReactNode;
  required?: boolean;
}

export function Field({ label, children, required }: FieldProps) {
  return (
    <div className="mb-4">
      <label className="block text-[12.5px] font-semibold text-foreground-soft">
        <span className="mb-1.5 block">
          {label}
          {required && (
            <span aria-hidden="true" className="ml-[3px] text-destructive">
              *
            </span>
          )}
        </span>
        {children}
      </label>
    </div>
  );
}
