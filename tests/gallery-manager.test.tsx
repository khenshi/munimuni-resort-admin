// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GalleryManager } from "@/components/ui/gallery-manager";
import type { MediaImage } from "@/lib/media/types";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  getImages: vi.fn(),
  scroll: vi.fn(),
  createPreview: vi.fn(),
  revokePreview: vi.fn(),
}));
vi.mock("@/lib/media/media-api", () => ({
  uploadGalleryImage: mocks.upload,
  getGalleryImages: mocks.getImages,
  deleteGalleryImage: vi.fn(),
  reorderGalleryImages: vi.fn(),
  updateGalleryImage: vi.fn(),
}));

const image: MediaImage = {
  id: "image-1",
  url: "/image.webp",
  width: 400,
  height: 300,
  format: "webp",
  altText: "Existing image",
  position: 0,
  isCover: true,
};

function renderGallery() {
  return render(
    <GalleryManager
      resource="accommodation-types"
      resourceId="type-1"
      initialImages={[image]}
      maxImages={10}
      title="Images"
      embedded
    />,
  );
}

function chooseFile() {
  const file = new File(["image data"], "new-image.webp", {
    type: "image/webp",
  });
  fireEvent.change(screen.getByLabelText("Choose gallery image"), {
    target: { files: { item: () => file } },
  });
  return file;
}

beforeEach(() => {
  mocks.upload.mockReset().mockResolvedValue([]);
  mocks.getImages.mockReset().mockResolvedValue([image]);
  mocks.scroll.mockClear();
  mocks.createPreview
    .mockReset()
    .mockReturnValueOnce("blob:preview-1")
    .mockReturnValue("blob:preview-2");
  mocks.revokePreview.mockClear();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = mocks.createPreview;
      static revokeObjectURL = mocks.revokePreview;
    },
  );
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: mocks.scroll,
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("discoverable gallery upload flow", () => {
  it("shows a local thumbnail beside the upload fields and releases previews when replaced or closed", () => {
    const { unmount } = renderGallery();
    const file = chooseFile();
    const thumbnail = screen.getByRole("img", {
      name: "Preview of new-image.webp",
    });
    expect(thumbnail).toHaveAttribute("src", "blob:preview-1");
    expect(thumbnail.parentElement).toHaveClass("flex-col", "sm:flex-row");
    expect(mocks.createPreview).toHaveBeenCalledWith(file);
    chooseFile();
    expect(mocks.revokePreview).toHaveBeenCalledWith("blob:preview-1");
    expect(
      screen.getByRole("img", { name: "Preview of new-image.webp" }),
    ).toHaveAttribute("src", "blob:preview-2");
    unmount();
    expect(mocks.revokePreview).toHaveBeenCalledWith("blob:preview-2");
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("uses one Images heading without a second spaced Gallery section", () => {
    renderGallery();
    expect(screen.getByRole("heading", { name: "Images" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Gallery" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Images" }).closest("section"),
    ).not.toHaveClass("mt-5", "border-t", "pt-5");
  });

  it("places the upload controls before existing images, scrolls to them, and focuses them", () => {
    renderGallery();
    chooseFile();
    const panel = screen.getByRole("group", { name: "Image upload" });
    expect(
      panel.compareDocumentPosition(screen.getByRole("list")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      within(panel).getByRole("textbox", { name: "Alternative text" }),
    ).toHaveFocus();
    expect(mocks.scroll).toHaveBeenCalledWith({ block: "nearest" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("cancels without uploading and restores focus to Add image", () => {
    renderGallery();
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: "Cancel upload" }));
    expect(
      screen.queryByRole("group", { name: "Image upload" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add image" })).toHaveFocus();
    expect(mocks.revokePreview).toHaveBeenCalledWith("blob:preview-1");
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("uploads selected metadata and removes the composer after success", async () => {
    renderGallery();
    const file = chooseFile();
    const panel = screen.getByRole("group", { name: "Image upload" });
    fireEvent.change(within(panel).getByRole("textbox"), {
      target: { value: "New room" },
    });
    fireEvent.click(within(panel).getByRole("checkbox"));
    fireEvent.click(
      within(panel).getByRole("button", { name: "Upload image" }),
    );
    await waitFor(() =>
      expect(mocks.upload).toHaveBeenCalledWith(
        "accommodation-types",
        "type-1",
        { file, altText: "New room", isCover: true },
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("group", { name: "Image upload" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("keeps the composer and file available after a failed upload", async () => {
    mocks.upload.mockRejectedValueOnce(new Error("Network failure"));
    renderGallery();
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: "Upload image" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The gallery could not be updated",
    );
    expect(screen.getByText("new-image.webp")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload image" })).toBeEnabled();
  });
});
