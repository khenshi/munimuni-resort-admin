"use client";

import { useRef, useState } from "react";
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

  function selectCover(id: string) {
    onChange(
      uploads.map((upload) => ({
        ...upload,
        isCover: upload.id === id,
      })),
    );
  }

  return (
    <fieldset className="space-y-3">
      <legend className="text-[12.5px] font-semibold text-foreground-soft">
        Initial images
      </legend>
      <p className="text-xs text-muted-foreground">
        Optional. Images upload one at a time after the record is created.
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
                className="rounded-lg border border-border p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {upload.file.name}
                    </p>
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
                    type="radio"
                    name="initialCoverImage"
                    checked={upload.isCover}
                    disabled={disabled || persisted}
                    onChange={() => selectCover(upload.id)}
                  />
                  Use as cover image
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || uploads.length >= maxImages}
        onChange={(event) => addFiles(event.target.files)}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-border file:bg-background file:px-3 file:py-2 file:font-semibold disabled:opacity-50"
      />
      <p className="text-xs text-muted-foreground">
        JPEG, PNG, or WebP; maximum 5 MB each; up to {maxImages} images.
      </p>
    </fieldset>
  );
}
