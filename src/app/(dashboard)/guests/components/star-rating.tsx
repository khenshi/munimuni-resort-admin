export function StarRating({ n }: { n: number }) {
  return (
    <span style={{ color: "#0a0a0a", fontSize: 14 }}>
      {"★".repeat(n)}
      {"☆".repeat(5 - n)}
    </span>
  );
}
