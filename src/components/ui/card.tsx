import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  title?: string;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  tone?: "surface" | "transparent";
}

export function Card({
  children,
  title,
  action,
  className = "",
  bodyClassName = "",
  tone = "surface",
}: CardProps) {
  const hasHeader = Boolean(title || action);

  return (
    <section
      className={`overflow-hidden rounded-xl border border-border shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${tone === "surface" ? "bg-surface" : ""} ${className}`}
    >
      {hasHeader && (
        <header className="flex items-center justify-between gap-3 border-b border-border-soft px-[18px] py-3.5">
          {title && (
            <h3 className="m-0 text-sm font-semibold tracking-[-0.01em] text-foreground">
              {title}
            </h3>
          )}
          {action}
        </header>
      )}
      <div className={`${hasHeader ? "p-4" : "p-[18px]"} ${bodyClassName}`}>
        {children}
      </div>
    </section>
  );
}
