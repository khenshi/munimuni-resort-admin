import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  tone?: "default" | "on-primary";
}

const toneClasses: Record<NonNullable<InputProps["tone"]>, string> = {
  default:
    "border-border bg-surface text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/30",
  "on-primary":
    "border-primary-foreground/45 bg-primary-foreground/85 text-on-light-surface placeholder:text-on-light-muted focus:border-primary-foreground/90 focus:bg-primary-foreground/95 focus:ring-primary-foreground/25",
};

export function Input({
  className = "",
  type = "text",
  tone = "default",
  ...props
}: InputProps) {
  return (
    <input
      {...props}
      type={type}
      data-tone={tone}
      className={`w-full rounded-[9px] border px-3 py-2.25 font-body text-[13.5px] outline-none transition-[background,border-color,box-shadow] duration-150 focus:ring-3 ${toneClasses[tone]} ${className}`}
    />
  );
}
