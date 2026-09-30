export function DescriptionPreview({
  description,
}: {
  description: string | null;
}) {
  return (
    <p title={description ?? undefined} className="w-64 truncate">
      {description?.trim() || "No description"}
    </p>
  );
}
