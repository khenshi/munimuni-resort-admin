import type { ReactNode, SelectHTMLAttributes } from "react";

interface SelectProps extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "children"
> {
  options?: string[];
  children?: ReactNode;
  placeholder?: string;
}

export function Select({
  options = [],
  children,
  placeholder,
  className = "",
  ...props
}: SelectProps) {
  return (
    <select
      {...props}
      className={`w-full cursor-pointer rounded-[9px] border border-border bg-surface px-3 py-2.25 font-body text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30 ${className}`}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {children ??
        options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
    </select>
  );
}
