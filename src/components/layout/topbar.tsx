import { UserRound } from "lucide-react";
import { ThemeToggle } from "@/components/ui";

interface TopbarProps {
  todayLabel: string;
}

export function Topbar({ todayLabel }: TopbarProps) {
  return (
    <header className="flex h-15 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-7">
      <p className="m-0 truncate text-[13px] font-medium text-muted-foreground">
        {todayLabel}
        <span className="hidden sm:inline">
          <span className="mx-2 text-border">·</span>
          Aundanao, Samal Island
        </span>
      </p>

      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />
        <div
          className="flex items-center gap-2.5 border-l border-border pl-3"
          aria-label="Current user: Staff account, preview mode"
        >
          <div className="hidden text-right sm:block">
            <p className="m-0 text-[12.5px] leading-4 font-semibold text-foreground">
              Staff account
            </p>
            <p className="m-0 font-accent text-[10.5px] leading-4 font-medium tracking-[0.08em] text-muted-foreground uppercase">
              Preview mode
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/20 bg-primary-soft text-primary">
            <UserRound aria-hidden="true" className="h-4.5 w-4.5" />
          </div>
        </div>
      </div>
    </header>
  );
}
