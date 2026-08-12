import type { ReactNode } from "react";

interface DataTextProps {
  children: ReactNode;
  className?: string;
}

export function DataText({ children, className = "" }: DataTextProps) {
  return (
    <span
      className={`whitespace-nowrap font-mono text-xs font-medium tracking-[-0.01em] text-foreground-soft ${className}`}
    >
      {children}
    </span>
  );
}
