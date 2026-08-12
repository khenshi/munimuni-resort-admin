"use client";

import type { InputHTMLAttributes } from "react";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  onChange?: (value: string) => void;
};

export function Input({
  onChange,
  className = "",
  type = "text",
  ...props
}: InputProps) {
  return (
    <input
      {...props}
      type={type}
      onChange={(event) => onChange?.(event.target.value)}
      className={`w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 font-body text-[13.5px] text-foreground outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground focus:border-primary focus:ring-3 focus:ring-primary/30 ${className}`}
    />
  );
}
