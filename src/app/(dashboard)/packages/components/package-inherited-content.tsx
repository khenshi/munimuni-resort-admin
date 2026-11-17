import { MediaImageView } from "@/components/ui";
import type { AccommodationType } from "@/lib/accommodations/types";
import { selectPackageCoverImage, type MediaImage } from "@/lib/media/types";
import type { PackageRequirement } from "@/lib/packages/types";

export function PackageInheritedContent({
  requirements,
  accommodationTypes,
  packageImages,
  amenitiesUnavailable = false,
}: {
  requirements: PackageRequirement[];
  accommodationTypes: AccommodationType[];
  packageImages: MediaImage[];
  amenitiesUnavailable?: boolean;
}) {
  const cover = selectPackageCoverImage(packageImages, requirements);
  return (
    <section className="space-y-4" aria-label="Inherited package content">
      <h3 className="text-sm font-semibold">Included accommodations</h3>
      {requirements.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No accommodations selected.
        </p>
      ) : (
        <div className="space-y-3">
          {requirements.map(({ accommodationType: room, quantity }) => {
            const current = accommodationTypes.find(
              (type) => type.id === room.id,
            );
            const amenities = current?.amenities.filter(
              (amenity) => amenity.isActive,
            );
            const photos = [...room.images]
              .sort((left, right) => left.position - right.position)
              .slice(0, 3);
            return (
              <article
                key={room.id}
                className="grid gap-4 rounded-xl border border-border-soft p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,260px)]"
              >
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold">
                    {quantity} × {room.name}
                  </h4>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Up to {room.maxGuests} guests per unit ·{" "}
                    {quantity * room.maxGuests} across included units
                  </p>
                  <h5 className="mt-3 text-xs font-semibold text-foreground">
                    Amenities
                  </h5>
                  {amenities?.length ? (
                    <ul
                      aria-label={`${room.name} amenities`}
                      className="mt-2 flex flex-wrap gap-2"
                    >
                      {amenities.map((amenity) => (
                        <li
                          key={amenity.id}
                          className="rounded-full bg-background px-2.5 py-1 text-xs text-foreground-muted"
                        >
                          {amenity.name}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {current && !amenitiesUnavailable
                        ? "No active amenities listed."
                        : "Amenities unavailable."}
                    </p>
                  )}
                </div>
                <section
                  className="min-w-0 border-t border-border-soft pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4"
                  aria-label={`${room.name} photos`}
                >
                  <h5 className="text-xs font-semibold">
                    Accommodation photos
                  </h5>
                  {photos.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      No accommodation photos added yet.
                    </p>
                  ) : (
                    <ul className="mt-2 grid max-w-64 grid-cols-3 gap-2">
                      {photos.map((image, index) => (
                        <li key={image.id} className="min-w-0">
                          <a
                            href={image.url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`View ${image.altText || `${room.name} photo ${index + 1}`} full size`}
                            className="block rounded-lg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
                          >
                            <MediaImageView
                              image={image}
                              fallbackLabel={`${room.name} photo ${index + 1}`}
                              className="w-full rounded-lg outline outline-black/10 dark:outline-white/10"
                            />
                          </a>
                          {image.id === cover?.id && (
                            <span className="mt-1 inline-block rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">
                              Cover
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {room.images.length > 3 && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Showing 3 of {room.images.length} photos
                    </p>
                  )}
                </section>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
