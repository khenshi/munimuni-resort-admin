"use client";

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { GripVertical, ImagePlus } from "lucide-react";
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
  onChanged?: (images: MediaImage[]) => void;
  title?: string;
  embedded?: boolean;
}

export function GalleryManager({
  resource,
  resourceId,
  initialImages,
  maxImages,
  onChanged,
  title = "Gallery",
  embedded = false,
}: GalleryManagerProps) {
  const [images, setImages] = useState(initialImages);
  const [altDrafts, setAltDrafts] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<{
    file: File;
    url: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(
    initialImages.find((image) => image.isCover)?.id ??
      initialImages[0]?.id ??
      null,
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      !selectedFile ||
      !acceptedTypes.has(selectedFile.type) ||
      selectedFile.size > maximumFileSize
    ) {
      setUploadPreview(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setUploadPreview({ file: selectedFile, url });
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    if (!selectedFile) return;
    uploadPanelRef.current?.scrollIntoView({ block: "nearest" });
    uploadPanelRef.current
      ?.querySelector<HTMLInputElement>('input[type="text"]')
      ?.focus({ preventScroll: true });
  }, [selectedFile]);

  useEffect(() => {
    setImages(initialImages);
  }, [initialImages]);

  useEffect(() => {
    if (!images.some((image) => image.id === selectedImageId)) {
      setSelectedImageId(
        images.find((image) => image.isCover)?.id ?? images[0]?.id ?? null,
      );
    }
  }, [images, selectedImageId]);

  useEffect(() => {
    setAltDrafts(
      Object.fromEntries(
        images.map((image) => [image.id, image.altText ?? ""]),
      ),
    );
  }, [images]);

  async function refresh(): Promise<void> {
    const refreshedImages = await getGalleryImages(resource, resourceId);
    setImages(refreshedImages);
    onChanged?.(refreshedImages);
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

  const [uploadAltText, setUploadAltText] = useState("");
  const [uploadIsCover, setUploadIsCover] = useState(false);

  function handleUpload() {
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
    void run(async () => {
      await uploadGalleryImage(resource, resourceId, {
        file: selectedFile,
        altText: uploadAltText.trim() || undefined,
        isCover: uploadIsCover ? true : undefined,
      });
      await refresh();
      setSelectedFile(null);
      setUploadAltText("");
      setUploadIsCover(false);
      if (fileRef.current) fileRef.current.value = "";
    });
  }

  function reorder(imageId: string, targetIndex: number) {
    const currentIndex = images.findIndex((image) => image.id === imageId);
    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= images.length ||
      currentIndex === targetIndex
    )
      return;
    const reordered = [...images];
    const [moved] = reordered.splice(currentIndex, 1);
    reordered.splice(targetIndex, 0, moved);
    void run(async () => {
      const refreshedImages = await reorderGalleryImages(
        resource,
        resourceId,
        reordered.map((image) => image.id),
      );
      setImages(refreshedImages);
      onChanged?.(refreshedImages);
    });
  }

  function dropOn(event: DragEvent<HTMLLIElement>, targetIndex: number) {
    event.preventDefault();
    if (draggedImageId) reorder(draggedImageId, targetIndex);
    setDraggedImageId(null);
  }

  function reorderWithKeyboard(
    event: KeyboardEvent<HTMLDivElement>,
    imageId: string,
    index: number,
  ) {
    const columns = window.matchMedia("(min-width: 460px)").matches ? 2 : 1;
    const offset =
      event.key === "ArrowLeft"
        ? -1
        : event.key === "ArrowRight"
          ? 1
          : event.key === "ArrowUp"
            ? -columns
            : event.key === "ArrowDown"
              ? columns
              : 0;
    if (!offset) return;
    event.preventDefault();
    reorder(imageId, Math.max(0, Math.min(images.length - 1, index + offset)));
  }

  const selectedImage =
    images.find((image) => image.id === selectedImageId) ?? null;

  function openFilePicker(): void {
    if (busy || images.length >= maxImages) return;
    fileRef.current?.click();
  }

  return (
    <section
      className={embedded ? "" : "mt-5 border-t border-border-soft pt-5"}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {images.length} of {maxImages} images · JPEG, PNG, or WebP up to 5
            MB
          </p>
        </div>
        <input
          ref={fileRef}
          aria-label="Choose gallery image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy || images.length >= maxImages}
          onChange={(event) => {
            setError(null);
            setSelectedFile(event.target.files?.item(0) ?? null);
          }}
          className="sr-only"
        />
        <Button
          type="button"
          size="sm"
          disabled={busy || images.length >= maxImages}
          onClick={openFilePicker}
        >
          <ImagePlus aria-hidden="true" size={15} />
          {selectedFile ? "Choose another" : "Add image"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {selectedFile && (
        <div
          ref={uploadPanelRef}
          role="group"
          aria-label="Image upload"
          className="mt-4 rounded-xl border border-border p-3"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            {uploadPreview?.file === selectedFile ? (
              <MediaImageView
                image={{
                  id: "upload-preview",
                  url: uploadPreview.url,
                  width: 160,
                  height: 120,
                  format: selectedFile.type,
                  altText: `Preview of ${selectedFile.name}`,
                  position: 0,
                  isCover: false,
                }}
                fallbackLabel="Selected image"
                className="w-32 shrink-0 rounded-lg"
                priority
              />
            ) : (
              <div className="flex aspect-4/3 w-32 shrink-0 items-center justify-center rounded-lg bg-background px-2 text-center text-xs text-muted-foreground">
                Preview unavailable
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p
                className="truncate text-sm font-medium"
                title={selectedFile.name}
              >
                {selectedFile.name}
              </p>
              <label className="mt-3 block text-xs font-semibold">
                Alternative text
                <Input
                  value={uploadAltText}
                  onChange={(event) => setUploadAltText(event.target.value)}
                  maxLength={200}
                  disabled={busy}
                  className="mt-1"
                />
              </label>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={uploadIsCover}
                onChange={(event) => setUploadIsCover(event.target.checked)}
                disabled={busy}
              />
              Use as cover image
            </label>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setSelectedFile(null);
                  setUploadAltText("");
                  setUploadIsCover(false);
                  setError(null);
                  if (fileRef.current) fileRef.current.value = "";
                  fileRef.current?.parentElement
                    ?.querySelector<HTMLButtonElement>("button")
                    ?.focus();
                }}
              >
                Cancel upload
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy || images.length >= maxImages}
                onClick={handleUpload}
              >
                {busy ? "Uploading…" : "Upload image"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {images.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No images have been uploaded.
        </p>
      ) : (
        <>
          <p className="mt-2 text-xs text-muted-foreground">
            Drag images to reorder them. Select one to edit its details.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {images.map((image, index) => (
              <li
                key={image.id}
                draggable={!busy}
                onDragStart={() => setDraggedImageId(image.id)}
                onDragEnd={() => setDraggedImageId(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => dropOn(event, index)}
                className={`relative min-w-0 rounded-xl border-2 transition-[border-color,opacity] ${draggedImageId === image.id ? "border-primary opacity-60" : selectedImageId === image.id ? "border-primary" : "border-transparent"}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedImageId(image.id);
                    setPendingDelete(null);
                  }}
                  disabled={busy}
                  className="block w-full cursor-pointer overflow-hidden rounded-[10px] bg-background text-left focus-visible:ring-3 focus-visible:ring-primary/30"
                >
                  <MediaImageView
                    image={image}
                    fallbackLabel="Gallery image"
                    className="aspect-4/3 w-full rounded-none"
                  />
                </button>
                <div
                  role="button"
                  tabIndex={busy ? -1 : 0}
                  aria-label={`Reorder image ${index + 1}. Drag it or use the arrow keys.`}
                  onKeyDown={(event) =>
                    reorderWithKeyboard(event, image.id, index)
                  }
                  className="absolute top-2 left-2 flex cursor-grab items-center gap-1 rounded-full bg-surface/95 px-2 py-1 text-xs font-semibold text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.12)] focus-visible:ring-3 focus-visible:ring-primary/30 active:cursor-grabbing"
                >
                  <GripVertical aria-hidden="true" size={13} />
                  {index + 1}
                </div>
                {image.isCover && (
                  <span className="absolute top-2 right-2 rounded-full bg-primary px-2 py-1 text-xs font-semibold text-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]">
                    Cover
                  </span>
                )}
              </li>
            ))}
          </ul>
          {selectedImage && (
            <div className="mt-4 rounded-xl bg-background p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">
                  Image{" "}
                  {images.findIndex((image) => image.id === selectedImage.id) +
                    1}
                </p>
                {selectedImage.isCover && (
                  <span className="text-xs font-semibold text-primary">
                    Current cover
                  </span>
                )}
              </div>
              <label className="mt-3 block text-xs font-semibold">
                Alternative text
                <Input
                  className="mt-1"
                  value={altDrafts[selectedImage.id] ?? ""}
                  maxLength={200}
                  disabled={busy}
                  onChange={(event) =>
                    setAltDrafts((current) => ({
                      ...current,
                      [selectedImage.id]: event.target.value,
                    }))
                  }
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={
                    busy ||
                    (altDrafts[selectedImage.id] ?? "") ===
                      (selectedImage.altText ?? "")
                  }
                  onClick={() =>
                    void run(async () => {
                      await updateGalleryImage(
                        resource,
                        resourceId,
                        selectedImage.id,
                        {
                          altText: altDrafts[selectedImage.id]?.trim() || null,
                        },
                      );
                      await refresh();
                    })
                  }
                >
                  Save text
                </Button>
                {!selectedImage.isCover && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await updateGalleryImage(
                          resource,
                          resourceId,
                          selectedImage.id,
                          { isCover: true },
                        );
                        await refresh();
                      })
                    }
                  >
                    Set as cover
                  </Button>
                )}
                {pendingDelete === selectedImage.id ? (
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
                            selectedImage.id,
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
                    onClick={() => setPendingDelete(selectedImage.id)}
                  >
                    Delete image
                  </Button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
