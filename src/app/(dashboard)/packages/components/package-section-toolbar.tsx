import type { ReactNode } from "react";

export function PackageSectionToolbar({
  children,
  actions,
}: {
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between [&_[role=tablist]]:mb-0">
      <div className="min-w-0">{children}</div>
      {actions}
    </div>
  );
}
