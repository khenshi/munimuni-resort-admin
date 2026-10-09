// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AccommodationTypeFormDialog,
  AccommodationTypesView,
} from "@/app/(dashboard)/accommodations/components/accommodation-types-view";
import type {
  AccommodationType,
  AccommodationTypeMutationResponse,
} from "@/lib/accommodations/types";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  listAmenities: vi.fn(),
  listTypes: vi.fn(),
  uploadGalleryImage: vi.fn(),
}));

vi.mock("@/lib/accommodations/accommodations-api", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("@/lib/accommodations/accommodations-api")
    >();
  return {
    ...original,
    listAmenities: mocks.listAmenities,
    listAccommodationTypes: mocks.listTypes,
  };
});

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { id: "staff-1", permissions: ["accommodations:read"] },
  }),
}));

vi.mock("@/lib/media/media-api", () => ({
  uploadGalleryImage: mocks.uploadGalleryImage,
}));

const existingType: AccommodationType = {
  id: "type-1",
  name: "Seaside",
  description: null,
  maxGuests: 4,
  status: "INACTIVE",
  amenities: [],
  images: [],
  unitCount: 3,
  activeUnitCount: 3,
  createdAt: "2026-09-21T08:00:00.000Z",
  updatedAt: "2026-09-21T08:00:00.000Z",
};

const mutationResponse: AccommodationTypeMutationResponse = {
  ...existingType,
  generatedUnits: [
    {
      id: "unit-1",
      code: "SEASIDE-01",
      name: "Seaside 1",
      status: "ACTIVE",
    },
  ],
};

beforeEach(() => {
  mocks.listAmenities.mockResolvedValue({
    data: [],
    pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
  });
  mocks.uploadGalleryImage.mockResolvedValue([]);
  vi.stubGlobal("crypto", { randomUUID: () => "upload-1" });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AccommodationTypeFormDialog", () => {
  it("uses a deliberate Name column within the shared full-width table", async () => {
    mocks.listTypes.mockResolvedValue({
      data: [existingType],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    render(<AccommodationTypesView />);
    expect(await screen.findByText("Seaside")).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveClass("table-fixed");
    expect(screen.getByRole("table")).toHaveClass("w-full");
    expect(screen.getByRole("columnheader", { name: "Name" })).not.toHaveClass(
      "w-110",
    );
    expect(screen.getByRole("columnheader", { name: "Actions" })).toHaveClass(
      "sticky",
      "right-0",
    );
    expect(screen.getByText("Seaside")).toHaveClass("truncate");
  });
  it("keeps the edit form free of redundant configuration guidance", () => {
    renderForm({ item: existingType, onSubmit: vi.fn() });
    expect(
      screen.getByRole("heading", { name: "Edit accommodation type" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Amenities" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Update accommodation configuration"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Required fields are marked/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/The physical-unit total is unchanged/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Set the guest capacity/),
    ).not.toBeInTheDocument();
  });

  it("validates that the required quantity is a whole number from 1 through 100", async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });

    fireEvent.change(
      screen.getByRole("spinbutton", { name: /Number of Physical Units/i }),
      {
        target: { value: "0" },
      },
    );
    fireEvent.submit(document.querySelector("form")!);

    expect(
      await screen.findByText("Enter a whole number from 1 through 100."),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the create generation payload", async () => {
    const onSubmit = vi.fn().mockResolvedValue(mutationResponse);
    renderForm({ onSubmit });

    await fillCreateFields();
    fireEvent.change(
      screen.getByRole("spinbutton", { name: /Number of Physical Units/i }),
      {
        target: { value: "3" },
      },
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create accommodation" }),
    );

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Seaside",
        description: null,
        maxGuests: 4,
        amenityIds: [],
        unitGeneration: { count: 3, codePrefix: "SEASIDE" },
      }),
    );
  });

  it("submits an edit increase target and omits provisioning for an equal quantity", async () => {
    const increase = vi.fn().mockResolvedValue({
      ...mutationResponse,
      unitCount: 5,
      generatedUnits: [],
    });
    const first = renderForm({ item: existingType, onSubmit: increase });
    fireEvent.change(
      screen.getByRole("spinbutton", { name: /Number of Physical Units/i }),
      {
        target: { value: "5" },
      },
    );
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(increase).toHaveBeenCalledWith({
        unitProvisioning: { targetCount: 5, codePrefix: "SEASIDE" },
      }),
    );
    first.unmount();

    const equal = vi
      .fn()
      .mockResolvedValue({ ...mutationResponse, generatedUnits: [] });
    renderForm({ item: existingType, onSubmit: equal });
    await userEvent.type(screen.getByLabelText("Description"), "Updated");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(equal).toHaveBeenCalledWith({ description: "Updated" }),
    );
  });

  it("explains manual deactivation immediately for a decrease", () => {
    const onSubmit = vi.fn();
    renderForm({ item: existingType, onSubmit });
    fireEvent.change(
      screen.getByRole("spinbutton", { name: /Number of Physical Units/i }),
      {
        target: { value: "2" },
      },
    );

    expect(
      screen.getByText(/cannot be reduced automatically/i),
    ).toHaveTextContent(
      /Manage or deactivate excess units in the Physical Units tab/i,
    );
    fireEvent.submit(document.querySelector("form")!);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    [403, "Forbidden", "You do not have permission", "req-permission"],
    [
      409,
      "Target conflicts with current units",
      "Target conflicts",
      "req-conflict",
    ],
  ])(
    "displays %i errors and their request IDs",
    async (status, message, expected, requestId) => {
      const onSubmit = vi
        .fn()
        .mockRejectedValue(new ApiRequestError({ status, message, requestId }));
      renderForm({ onSubmit });
      await fillCreateFields();
      await userEvent.click(
        screen.getByRole("button", { name: "Create accommodation" }),
      );

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(expected);
      expect(alert).toHaveTextContent(`Request ID: ${requestId}`);
    },
  );

  it("maps nested validation errors to quantity and prefix fields", async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiRequestError({
        status: 400,
        message: "Validation failed",
        body: {
          statusCode: 400,
          message: "Validation failed",
          errors: [
            {
              code: "too_small",
              message: "Quantity is required",
              path: ["unitGeneration", "count"],
            },
            {
              code: "invalid_format",
              message: "Prefix is invalid",
              path: ["unitGeneration", "codePrefix"],
            },
          ],
        },
      }),
    );
    renderForm({ onSubmit });
    await fillCreateFields();
    await userEvent.click(
      screen.getByRole("button", { name: "Create accommodation" }),
    );

    expect(await screen.findByText("Quantity is required")).toBeInTheDocument();
    expect(screen.getByText("Prefix is invalid")).toBeInTheDocument();
  });

  it("disables repeat submission while saving", async () => {
    let resolve: (value: AccommodationTypeMutationResponse) => void = () =>
      undefined;
    const onSubmit = vi.fn().mockReturnValue(
      new Promise<AccommodationTypeMutationResponse>((done) => {
        resolve = done;
      }),
    );
    renderForm({ onSubmit });
    await fillCreateFields();
    await userEvent.click(
      screen.getByRole("button", { name: "Create accommodation" }),
    );

    expect(screen.getByRole("button", { name: /Saving/i })).toBeDisabled();
    fireEvent.submit(document.querySelector("form")!);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    resolve(mutationResponse);
    await waitFor(() =>
      expect(screen.queryByText(/Saving/i)).not.toBeInTheDocument(),
    );
  });

  it("retries a failed image without resubmitting type or unit creation", async () => {
    const onSubmit = vi.fn().mockResolvedValue(mutationResponse);
    mocks.uploadGalleryImage
      .mockRejectedValueOnce(new Error("upload failed"))
      .mockResolvedValueOnce([]);
    renderForm({ onSubmit });
    await fillCreateFields();
    const file = new File(["image"], "seaside.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("Choose images"), file);
    await userEvent.click(
      screen.getByRole("button", { name: "Create accommodation" }),
    );

    expect(
      await screen.findByRole("button", { name: "Retry failed uploads" }),
    ).toBeEnabled();
    await userEvent.click(
      screen.getByRole("button", { name: "Retry failed uploads" }),
    );
    await waitFor(() =>
      expect(mocks.uploadGalleryImage).toHaveBeenCalledTimes(2),
    );
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("supports keyboard dismissal and retains responsive dialog constraints", () => {
    const onClose = vi.fn();
    renderForm({ onClose });
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass(
      "w-full",
      "max-w-3xl",
      "max-h-[94vh]",
      "sm:max-h-[90vh]",
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

function renderForm({
  item,
  onSubmit,
  onClose,
}: {
  item?: AccommodationType;
  onSubmit?: ComponentProps<typeof AccommodationTypeFormDialog>["onSubmit"];
  onClose?: ComponentProps<typeof AccommodationTypeFormDialog>["onClose"];
} = {}) {
  return render(
    <AccommodationTypeFormDialog
      title={item ? "Edit accommodation type" : "Create accommodation type"}
      item={item}
      onClose={onClose ?? vi.fn()}
      onSubmit={onSubmit ?? vi.fn().mockResolvedValue(mutationResponse)}
      onSaved={vi.fn()}
    />,
  );
}

async function fillCreateFields() {
  await userEvent.type(
    screen.getByRole("textbox", { name: "Name" }),
    "Seaside",
  );
  await userEvent.type(
    screen.getByRole("spinbutton", { name: /Maximum guests/i }),
    "4",
  );
}
