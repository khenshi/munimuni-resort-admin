interface TopbarProps {
  todayLabel: string;
}

export function Topbar({ todayLabel }: TopbarProps) {
  return (
    <header className="flex h-13 shrink-0 items-center border-b border-border bg-surface px-7">
      <p className="m-0 text-[13px] font-medium text-muted-foreground">
        {todayLabel}
        <span className="mx-2 text-neutral-300">·</span>
        Aundanao, Samal Island
      </p>
    </header>
  );
}
