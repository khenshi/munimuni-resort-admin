import type { MediaImage } from "@/lib/media/types";
import { MediaImageView } from "./media-image";

interface GalleryViewProps {
  images: readonly MediaImage[];
  title?: string;
  coverImageId?: string | null;
  emptyLabel?: string;
  className?: string;
}

export function GalleryView({
  images,
  title = "Gallery",
  coverImageId,
  emptyLabel = "No gallery images have been added.",
  className = "",
}: GalleryViewProps) {
  const orderedImages = [...images].sort(
    (left, right) => left.position - right.position,
  );

  return (
    <section className={`mt-5 border-t border-border-soft pt-5 ${className}`}>
      <h3 className="text-sm font-semibold">{title}</h3>
      {orderedImages.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {orderedImages.map((image) => (
            <li key={image.id}>
              <a
                href={image.url}
                target="_blank"
                rel="noreferrer"
                className="group block rounded-lg focus-visible:ring-3 focus-visible:ring-primary/30"
                aria-label={`View ${image.altText || "gallery image"} full size`}
              >
                <MediaImageView
                  image={image}
                  fallbackLabel="Gallery image"
                  className="aspect-4/3 w-full rounded-lg"
                />
                <span className="mt-1.5 flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate">
                    {image.altText || "No alternative text"}
                  </span>
                  {(coverImageId === undefined
                    ? image.isCover
                    : image.id === coverImageId) && (
                    <span className="ml-auto shrink-0 rounded-full bg-primary-soft px-2 py-0.5 font-semibold text-primary">
                      Cover
                    </span>
                  )}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
