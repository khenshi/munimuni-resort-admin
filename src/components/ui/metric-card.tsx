"use client";

interface MetricCardProps {
  label: string;
  value: string | number;
  description?: string;
  variant?: "default" | "accent";
  onClick?: () => void;
}

export function MetricCard({
  label,
  value,
  description,
  variant = "default",
  onClick,
}: MetricCardProps) {
  const accent = variant === "accent";
  const className = `flex min-h-24 w-full flex-col justify-center rounded-xl border px-5 py-[18px] text-left transition-[box-shadow,transform,border-color] duration-150 ${
    accent
      ? "border-foreground bg-foreground shadow-[0_4px_16px_rgba(0,0,0,0.08)]"
      : "border-border bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
  } ${
    onClick
      ? "cursor-pointer hover:-translate-y-px hover:shadow-[0_4px_16px_rgba(0,0,0,0.08)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
      : "cursor-default"
  }`;

  const content = (
    <>
      <span
        className={`text-xs font-semibold tracking-[0.01em] ${
          accent ? "text-white/65" : "text-muted-foreground"
        }`}
      >
        {label}
      </span>
      <strong
        className={`mt-1.5 mb-0.5 text-[26px] leading-[1.1] font-bold tracking-[-0.03em] tabular-nums ${
          accent ? "text-white" : "text-foreground"
        }`}
      >
        {value}
      </strong>
      {description && (
        <span
          className={`text-xs font-medium ${
            accent ? "text-white/50" : "text-muted-foreground"
          }`}
        >
          {description}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {content}
      </button>
    );
  }

  return <article className={className}>{content}</article>;
}
