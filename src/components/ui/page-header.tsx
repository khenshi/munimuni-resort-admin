import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  meta?: ReactNode;
  children?: ReactNode;
}

export function PageHeader({
  title,
  description,
  meta,
  children,
}: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        <h1 className="m-0 font-body text-[22px] font-bold leading-[1.25] tracking-[-0.025em] text-foreground">
          {title}
        </h1>
        {(description || meta) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {description && (
              <p className="mb-0 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            )}
            {meta}
          </div>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </header>
  );
}
