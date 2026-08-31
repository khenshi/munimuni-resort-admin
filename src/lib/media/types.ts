export interface MediaImage {
  id: string;
  url: string;
  width: number;
  height: number;
  format: string;
  altText: string | null;
  position: number;
  isCover: boolean;
}

export function isMediaImage(value: unknown): value is MediaImage {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const image = value as Record<string, unknown>;
  return (
    typeof image.id === "string" &&
    typeof image.url === "string" &&
    typeof image.width === "number" &&
    typeof image.height === "number" &&
    typeof image.format === "string" &&
    (typeof image.altText === "string" || image.altText === null) &&
    typeof image.position === "number" &&
    typeof image.isCover === "boolean"
  );
}

export function selectCoverImage(
  images: readonly MediaImage[],
): MediaImage | null {
  return images.find((image) => image.isCover) ?? images[0] ?? null;
}

export function selectPackageCoverImage(
  images: readonly MediaImage[],
  requirements: readonly {
    accommodationType: { images: readonly MediaImage[] };
  }[],
): MediaImage | null {
  const packageCover = selectCoverImage(images);
  if (packageCover) return packageCover;
  for (const requirement of requirements) {
    const inheritedCover = selectCoverImage(
      requirement.accommodationType.images,
    );
    if (inheritedCover) return inheritedCover;
  }
  return null;
}
