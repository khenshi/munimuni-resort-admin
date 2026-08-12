"use client";

interface ActionButtonProps {
  label: string;
  onClick?: () => void;
  tone?: "primary" | "muted" | "neutral" | "destructive";
}

const toneClasses = {
  primary: "text-primary",
  muted: "text-muted-foreground",
  neutral: "text-status-neutral",
  destructive: "text-destructive",
} as const;

export function ActionBtn({
  label,
  onClick,
  tone = "primary",
}: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cursor-pointer border-0 bg-transparent px-0 py-0.5 font-body text-[12.5px] font-semibold tracking-[-0.01em] ${toneClasses[tone]}`}
    >
      {label}
    </button>
  );
}
