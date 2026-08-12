interface TopbarProps {
  todayLabel: string;
}

export function Topbar({ todayLabel }: TopbarProps) {
  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-7">
      <p className="m-0 text-[13px] font-medium text-muted-foreground">
        {todayLabel}
        <span className="mx-2 text-neutral-300">·</span>
        Aundanao, Samal Island
      </p>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          aria-label="Notifications"
          className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-background p-0 text-foreground-soft focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
        >
          <svg
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span className="absolute top-[7px] right-2 h-[7px] w-[7px] rounded-full border-[1.5px] border-surface bg-primary" />
        </button>

        <div className="flex items-center gap-[9px] rounded-full border border-border bg-surface py-[3px] pr-2.5 pl-[3px]">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-[11px] font-bold text-white">
            AD
          </div>
          <span className="text-[13px] font-semibold text-foreground">
            Admin
          </span>
        </div>
      </div>
    </header>
  );
}
