"use client";

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  accent?: boolean;
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  sub,
  accent = false,
  onClick,
}: StatCardProps) {
  const interactiveClasses = onClick
    ? "cursor-pointer hover:-translate-y-px hover:shadow-[0_4px_16px_rgba(0,0,0,0.08)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
    : "cursor-default";
  const toneClasses = accent
    ? "border-foreground bg-foreground shadow-[0_4px_16px_rgba(0,0,0,0.08)]"
    : "border-border bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]";

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") onClick();
            }
          : undefined
      }
      className={`flex min-h-24 flex-col justify-center rounded-xl border px-5 py-[18px] transition-[box-shadow,transform,border-color] duration-150 ${toneClasses} ${interactiveClasses}`}
    >
      <p
        className={`m-0 text-xs font-semibold tracking-[0.01em] ${
          accent ? "text-white/65" : "text-muted-foreground"
        }`}
      >
        {label}
      </p>
      <p
        className={`mt-1.5 mb-0.5 text-[26px] leading-[1.1] font-bold tracking-[-0.03em] tabular-nums ${
          accent ? "text-white" : "text-foreground"
        }`}
      >
        {value}
      </p>
      {sub && (
        <p
          className={`m-0 text-xs font-medium ${
            accent ? "text-white/50" : "text-muted-foreground"
          }`}
        >
          {sub}
        </p>
      )}
    </div>
  );
}
