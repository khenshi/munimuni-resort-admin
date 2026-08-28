import { apiRequest, ApiRequestError } from "@/lib/api";
import { isMediaImage, type MediaImage } from "./types";

export type GalleryResource =
  "packages" | "accommodation-types" | "equipment-types";

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The media service returned an invalid response.",
  });
}

function parseImage(value: unknown): MediaImage {
  if (!isMediaImage(value)) invalidResponse();
  return value;
}

function parseImages(value: unknown): MediaImage[] {
  if (!Array.isArray(value) || !value.every(isMediaImage)) invalidResponse();
  return value;
}

function resourcePath(resource: GalleryResource, resourceId: string): string {
  return `/${resource}/${encodeURIComponent(resourceId)}`;
}

export async function getGalleryImages(
  resource: GalleryResource,
  resourceId: string,
): Promise<MediaImage[]> {
  const response = await apiRequest<unknown>(
    resourcePath(resource, resourceId),
  );
  if (
    typeof response !== "object" ||
    response === null ||
    !("images" in response)
  )
    invalidResponse();
  return parseImages(response.images);
}

export async function uploadGalleryImage(
  resource: GalleryResource,
  resourceId: string,
  input: { file: File; altText?: string; isCover?: boolean },
): Promise<MediaImage> {
  const body = new FormData();
  body.append("file", input.file);
  if (input.altText) body.append("altText", input.altText);
  if (input.isCover !== undefined)
    body.append("isCover", String(input.isCover));
  return parseImage(
    await apiRequest<unknown>(`${resourcePath(resource, resourceId)}/images`, {
      method: "POST",
      body,
    }),
  );
}

export async function reorderGalleryImages(
  resource: GalleryResource,
  resourceId: string,
  imageIds: string[],
): Promise<MediaImage[]> {
  const response = await apiRequest<unknown>(
    `${resourcePath(resource, resourceId)}/images/order`,
    { method: "PUT", body: JSON.stringify({ imageIds }) },
  );
  if (
    typeof response !== "object" ||
    response === null ||
    !("images" in response)
  )
    invalidResponse();
  return parseImages(response.images);
}

export async function updateGalleryImage(
  resource: GalleryResource,
  resourceId: string,
  imageId: string,
  input: { altText?: string | null; isCover?: boolean },
): Promise<MediaImage> {
  return parseImage(
    await apiRequest<unknown>(
      `${resourcePath(resource, resourceId)}/images/${encodeURIComponent(imageId)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
}

export async function deleteGalleryImage(
  resource: GalleryResource,
  resourceId: string,
  imageId: string,
): Promise<void> {
  await apiRequest<null>(
    `${resourcePath(resource, resourceId)}/images/${encodeURIComponent(imageId)}`,
    { method: "DELETE" },
  );
}
