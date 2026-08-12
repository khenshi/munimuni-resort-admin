import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "muted" | "active" | "danger";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-background text-status-neutral [&>span]:bg-status-neutral",
  muted: "bg-background text-foreground-muted [&>span]:bg-muted-foreground",
  active: "bg-primary-soft text-primary [&>span]:bg-primary",
  danger: "bg-destructive-soft text-destructive [&>span]:bg-destructive",
};

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
}

export function Badge({ children, tone = "muted" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-[3px] pr-[9px] pl-[7px] text-xs font-semibold tracking-[-0.01em] ${toneClasses[tone]}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" />
      {children}
    </span>
  );
}
