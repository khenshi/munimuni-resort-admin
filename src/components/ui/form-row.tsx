import type { ReactNode } from "react";

interface FormRowProps {
  label: string;
  children: ReactNode;
  required?: boolean;
}

export function FormRow({ label, children, required }: FormRowProps) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label
        style={{
          display: "block",
          fontSize: 12.5,
          fontWeight: 600,
          color: "var(--ink-soft)",
        }}
      >
        <span style={{ display: "block", marginBottom: 6 }}>
          {label}
          {required && (
            <span
              aria-hidden="true"
              style={{ color: "var(--error)", marginLeft: 3 }}
            >
              *
            </span>
          )}
        </span>
        {children}
      </label>
    </div>
  );
}
