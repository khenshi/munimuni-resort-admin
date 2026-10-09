export function DescriptionPreview({
  description,
}: {
  description: string | null;
}) {
  return (
    <TruncatedText>{description?.trim() || "No description"}</TruncatedText>
  );
}
import { TruncatedText } from "@/components/ui";
