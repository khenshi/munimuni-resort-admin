"use client";

import type { InputHTMLAttributes } from "react";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  onChange?: (value: string) => void;
};

export function Input({
  onChange,
  style,
  type = "text",
  ...props
}: InputProps) {
  return (
    <input
      {...props}
      type={type}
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
        transition: "border-color 0.15s, box-shadow 0.15s",
        ...style,
      }}
      onFocus={(event) => {
        props.onFocus?.(event);
        event.currentTarget.style.borderColor = "var(--accent)";
        event.currentTarget.style.boxShadow = "var(--focus-ring)";
      }}
      onBlur={(event) => {
        props.onBlur?.(event);
        event.currentTarget.style.borderColor = "var(--border)";
        event.currentTarget.style.boxShadow = "none";
      }}
    />
  );
}
