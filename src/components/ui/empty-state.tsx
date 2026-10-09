import { DatabaseZap, type LucideIcon } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: LucideIcon;
}

export function EmptyState({
  title,
  description,
  icon: Icon = DatabaseZap,
}: EmptyStateProps) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
      <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
      </div>
      <h2 className="m-0 text-base font-semibold tracking-[-0.015em] text-foreground">
        {title}
      </h2>
      <p className="mt-2 mb-0 max-w-lg text-sm leading-6 text-foreground-muted">
        {description}
      </p>
    </div>
  );
}
