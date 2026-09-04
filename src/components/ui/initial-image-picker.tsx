"use client";

import { useId, useRef, useState } from "react";
import { Button } from "./button";
import { Input } from "./input";

const maximumFileSize = 5 * 1024 * 1024;
const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export type InitialImageStatus =
  "pending" | "uploading" | "uploaded" | "failed";

export interface InitialImageUpload {
  id: string;
  file: File;
  altText: string;
  isCover: boolean;
  status: InitialImageStatus;
  error: string | null;
}

export function InitialImagePicker({
  uploads,
  onChange,
  maxImages,
  disabled = false,
}: {
  uploads: InitialImageUpload[];
  onChange: (uploads: InitialImageUpload[]) => void;
  maxImages: number;
  disabled?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    const next = [...uploads];
    for (const file of Array.from(files)) {
      if (next.length >= maxImages) {
        setError(`A gallery can contain at most ${maxImages} images.`);
        break;
      }
      if (!acceptedTypes.has(file.type)) {
        setError(`${file.name} is not a JPEG, PNG, or WebP image.`);
        continue;
      }
      if (file.size > maximumFileSize) {
        setError(`${file.name} is larger than 5 MB.`);
        continue;
      }
      next.push({
        id: crypto.randomUUID(),
        file,
        altText: "",
        isCover: false,
        status: "pending",
        error: null,
      });
    }
    onChange(next);
    if (inputRef.current) inputRef.current.value = "";
  }

  function update(id: string, change: Partial<InitialImageUpload>) {
    onChange(
      uploads.map((upload) =>
        upload.id === id ? { ...upload, ...change } : upload,
      ),
    );
  }

  function toggleCover(id: string) {
    const isSelected = uploads.some(
      (upload) => upload.id === id && upload.isCover,
    );
    onChange(
      uploads.map((upload) => ({
        ...upload,
        isCover: isSelected ? false : upload.id === id,
      })),
    );
  }

  return (
    <fieldset className="space-y-3">
      <legend className="text-[12.5px] font-semibold text-foreground-soft">
        Initial images
      </legend>
      <p className="text-xs text-muted-foreground">
        Optional. Images upload one at a time after the record is created. The
        cover image is the primary image shown for this item, and only one can
        be selected.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {uploads.length > 0 && (
        <ul className="space-y-2">
          {uploads.map((upload) => {
            const persisted = upload.status === "uploaded";
            return (
              <li
                key={upload.id}
                className={`rounded-lg border p-3 ${
                  upload.isCover
                    ? "border-primary bg-primary-soft/30"
                    : "border-border"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold">
                        {upload.file.name}
                      </p>
                      {upload.isCover && (
                        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                          Cover image
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {upload.status === "pending" && "Ready to upload"}
                      {upload.status === "uploading" && "Uploading…"}
                      {upload.status === "uploaded" && "Uploaded"}
                      {upload.status === "failed" && "Upload failed"}
                    </p>
                  </div>
                  {!persisted && upload.status !== "uploading" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={disabled}
                      onClick={() =>
                        onChange(
                          uploads.filter((item) => item.id !== upload.id),
                        )
                      }
                    >
                      Remove
                    </Button>
                  )}
                </div>
                {upload.error && (
                  <p role="alert" className="mt-2 text-xs text-destructive">
                    {upload.error}
                  </p>
                )}
                <label className="mt-2 block text-xs font-semibold">
                  Alternative text
                  <Input
                    value={upload.altText}
                    maxLength={200}
                    disabled={disabled || persisted}
                    onChange={(event) =>
                      update(upload.id, { altText: event.target.value })
                    }
                    className="mt-1"
                  />
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={upload.isCover}
                    disabled={disabled || persisted}
                    onChange={() => toggleCover(upload.id)}
                  />
                  Use as cover image
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <div>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled || uploads.length >= maxImages}
          onChange={(event) => addFiles(event.target.files)}
          className="peer sr-only"
        />
        <label
          htmlFor={inputId}
          aria-disabled={disabled || uploads.length >= maxImages}
          className="inline-flex cursor-pointer items-center rounded-[9px] border border-border bg-surface px-3 py-2 text-[13.5px] font-semibold transition-[background,border-color,box-shadow] duration-150 hover:border-primary peer-focus-visible:ring-3 peer-focus-visible:ring-primary/30 peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
        >
          Choose images
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        JPEG, PNG, or WebP; maximum 5 MB each; up to {maxImages} images.
      </p>
    </fieldset>
  );
}
