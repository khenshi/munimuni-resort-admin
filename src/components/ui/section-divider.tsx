interface SectionDividerProps {
  label: string;
}

export function SectionDivider({ label }: SectionDividerProps) {
  return (
    <div className="my-[18px] mt-7 flex items-center gap-3">
      <span className="whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
        {label}
      </span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}
