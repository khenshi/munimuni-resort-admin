import type { ReactNode } from "react";

interface FieldProps {
  label: string;
  children: ReactNode;
  required?: boolean;
  error?: string;
}

export function Field({ label, children, required, error }: FieldProps) {
  return (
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
      {error && (
        <span
          role="alert"
          className="mt-1.5 block font-normal text-destructive"
        >
          {error}
        </span>
      )}
    </label>
  );
}
