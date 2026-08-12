"use client";

import type { SelectHTMLAttributes } from "react";

type SelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "children" | "onChange"
> & {
  options: string[];
  onChange?: (value: string) => void;
  placeholder?: string;
};

export function Select({
  options,
  onChange,
  placeholder,
  style,
  ...props
}: SelectProps) {
  return (
    <select
      {...props}
      onChange={(event) => onChange?.(event.target.value)}
      style={{
        width: "100%",
        padding: "9px 12px",
        border: "1px solid var(--border)",
        borderRadius: 9,
        fontSize: 13.5,
        fontFamily: "var(--font-body)",
        color: "var(--ink)",
        background: "var(--surface)",
        outline: "none",
        cursor: "pointer",
        ...style,
      }}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}
