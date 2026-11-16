import { GalleryView } from "@/components/ui";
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
            return (
              <article
                key={room.id}
                className="rounded-xl border border-border-soft p-4"
              >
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
                <GalleryView
                  title="Accommodation photos"
                  coverImageId={cover?.id ?? null}
                  images={room.images}
                  emptyLabel="No accommodation photos added yet."
                />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
