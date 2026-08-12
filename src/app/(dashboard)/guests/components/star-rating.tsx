export function StarRating({ n }: { n: number }) {
  return (
    <span className="text-foreground text-sm">
      {"★".repeat(n)}
      {"☆".repeat(5 - n)}
    </span>
  );
}
