"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiRequestError } from "@/lib/api";
import {
  deleteGalleryImage,
  getGalleryImages,
  reorderGalleryImages,
  updateGalleryImage,
  uploadGalleryImage,
  type GalleryResource,
} from "@/lib/media/media-api";
import type { MediaImage } from "@/lib/media/types";
import { Button } from "./button";
import { Input } from "./input";
import { MediaImageView } from "./media-image";

const maximumFileSize = 5 * 1024 * 1024;
const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The gallery could not be updated. Please try again.";
  if (error.status === 403)
    return "You no longer have permission to update this gallery.";
  if (error.status === 409)
    return "The gallery changed elsewhere. The latest images have been loaded; review them before retrying.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 502)
    return "Media storage is unavailable. Your selected file has been kept so you can retry.";
  if (error.status === 503)
    return "The media service is temporarily unavailable.";
  return error.message;
}

interface GalleryManagerProps {
  resource: GalleryResource;
  resourceId: string;
  initialImages: MediaImage[];
  maxImages: number;
  onChanged?: () => void;
}

export function GalleryManager({
  resource,
  resourceId,
  initialImages,
  maxImages,
  onChanged,
}: GalleryManagerProps) {
  const [images, setImages] = useState(initialImages);
  const [altDrafts, setAltDrafts] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setImages(initialImages);
  }, [initialImages]);

  useEffect(() => {
    setAltDrafts(
      Object.fromEntries(
        images.map((image) => [image.id, image.altText ?? ""]),
      ),
    );
  }, [images]);

  async function refresh(): Promise<void> {
    setImages(await getGalleryImages(resource, resourceId));
    onChanged?.();
  }

  async function run(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught: unknown) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        try {
          await refresh();
        } catch {
          // Keep the conflict as the actionable error when refresh also fails.
        }
      }
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setError("Choose a JPEG, PNG, or WebP image to upload.");
      return;
    }
    if (!acceptedTypes.has(selectedFile.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (selectedFile.size > maximumFileSize) {
      setError("Images must be 5 MB or smaller.");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      await uploadGalleryImage(resource, resourceId, {
        file: selectedFile,
        altText: String(data.get("altText") || "").trim() || undefined,
        isCover: data.get("isCover") === "on" ? true : undefined,
      });
      await refresh();
      setSelectedFile(null);
      form.reset();
      if (fileRef.current) fileRef.current.value = "";
    });
  }

  function move(imageId: string, offset: -1 | 1) {
    const currentIndex = images.findIndex((image) => image.id === imageId);
    const targetIndex = currentIndex + offset;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= images.length)
      return;
    const reordered = [...images];
    [reordered[currentIndex], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[currentIndex],
    ];
    void run(async () => {
      setImages(
        await reorderGalleryImages(
          resource,
          resourceId,
          reordered.map((image) => image.id),
        ),
      );
      onChanged?.();
    });
  }

  function openFilePicker(): void {
    if (busy || images.length >= maxImages) return;
    fileRef.current?.click();
  }

  return (
    <section className="mt-5 border-t border-border-soft pt-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Gallery</h3>
        <span className="text-xs text-muted-foreground">
          {images.length} / {maxImages}
        </span>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {images.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No images have been uploaded.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {images.map((image, index) => (
            <li key={image.id} className="rounded-lg border border-border p-3">
              <div className="flex gap-3">
                <MediaImageView
                  image={image}
                  fallbackLabel="Gallery image"
                  className="h-20 w-24 shrink-0 rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>Position {index + 1}</span>
                    {image.isCover && (
                      <span className="rounded-full bg-primary-soft px-2 py-0.5 font-semibold text-primary">
                        Cover
                      </span>
                    )}
                  </div>
                  <label className="mt-2 block text-xs font-semibold">
                    Alternative text
                    <Input
                      className="mt-1"
                      value={altDrafts[image.id] ?? ""}
                      maxLength={200}
                      disabled={busy}
                      onChange={(event) =>
                        setAltDrafts((current) => ({
                          ...current,
                          [image.id]: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || index === 0}
                  onClick={() => move(image.id, -1)}
                >
                  Move up
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || index === images.length - 1}
                  onClick={() => move(image.id, 1)}
                >
                  Move down
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={
                    busy ||
                    (altDrafts[image.id] ?? "") === (image.altText ?? "")
                  }
                  onClick={() =>
                    void run(async () => {
                      await updateGalleryImage(resource, resourceId, image.id, {
                        altText: altDrafts[image.id]?.trim() || null,
                      });
                      await refresh();
                    })
                  }
                >
                  Save text
                </Button>
                {!image.isCover && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await updateGalleryImage(
                          resource,
                          resourceId,
                          image.id,
                          {
                            isCover: true,
                          },
                        );
                        await refresh();
                      })
                    }
                  >
                    Set as cover
                  </Button>
                )}
                {pendingDelete === image.id ? (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => setPendingDelete(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await deleteGalleryImage(
                            resource,
                            resourceId,
                            image.id,
                          );
                          setPendingDelete(null);
                          await refresh();
                        })
                      }
                    >
                      Confirm delete
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={busy}
                    onClick={() => setPendingDelete(image.id)}
                  >
                    Delete
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="mt-4 space-y-3" onSubmit={submitUpload}>
        <div>
          <span className="block text-xs font-semibold">Add image</span>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || images.length >= maxImages}
              onChange={(event) =>
                setSelectedFile(event.target.files?.item(0) ?? null)
              }
              className="sr-only"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy || images.length >= maxImages}
              onClick={openFilePicker}
            >
              Choose file
            </Button>
            <span className="text-sm text-muted-foreground">
              {selectedFile?.name ?? "No file selected"}
            </span>
          </div>
        </div>
        <label className="block text-xs font-semibold">
          Alternative text
          <Input
            name="altText"
            maxLength={200}
            disabled={busy}
            className="mt-1"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input name="isCover" type="checkbox" disabled={busy} />
          Use as cover image
        </label>
        <Button
          type="submit"
          size="sm"
          disabled={busy || images.length >= maxImages}
        >
          {busy ? "Updating…" : "Upload image"}
        </Button>
        <p className="text-xs text-muted-foreground">
          JPEG, PNG, or WebP; one image per upload; maximum 5 MB.
        </p>
      </form>
    </section>
  );
}
