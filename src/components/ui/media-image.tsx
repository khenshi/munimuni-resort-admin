/* Backend image hosts are provider-neutral, so a native image preserves arbitrary HTTPS URLs. */
/* eslint-disable @next/next/no-img-element */
import type { MediaImage } from "@/lib/media/types";

export function MediaImageView({
  image,
  fallbackLabel,
  fallbackSrc,
  className = "",
  priority = false,
}: {
  image: MediaImage | null;
  fallbackLabel: string;
  fallbackSrc?: string;
  className?: string;
  priority?: boolean;
}) {
  if (!image && fallbackSrc)
    return (
      <img
        src={fallbackSrc}
        width={4}
        height={3}
        alt={`${fallbackLabel} image unavailable`}
        className={`aspect-4/3 object-cover ${className}`}
      />
    );
  if (!image)
    return (
      <div
        role="img"
        aria-label={`${fallbackLabel} image unavailable`}
        className={`flex aspect-4/3 items-center justify-center bg-primary-soft px-3 text-center text-xs font-medium text-muted-foreground ${className}`}
      >
        {fallbackLabel}
      </div>
    );
  return (
    <img
      src={image.url}
      width={image.width}
      height={image.height}
      alt={image.altText ?? fallbackLabel}
      loading={priority ? "eager" : "lazy"}
      className={`aspect-4/3 object-cover ${className}`}
    />
  );
}
