export function StarRating({ n }: { n: number }) {
  return (
    <span className="text-foreground [font-size:14px]">
      {"★".repeat(n)}
      {"☆".repeat(5 - n)}
    </span>
  );
}
