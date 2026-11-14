// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PackageFormDialog } from "@/app/(dashboard)/packages/components/packages-view";
import { ApiRequestError } from "@/lib/api";
import type { AccommodationType } from "@/lib/accommodations/types";
import type { StaffPackage } from "@/lib/packages/types";

const room: AccommodationType = {
  id: "room-1",
  name: "Family room",
  description: null,
  maxGuests: 4,
  unitCount: 4,
  activeUnitCount: 4,
  status: "ACTIVE",
  amenities: [],
  images: [],
  createdAt: "2026-09-30T00:00:00Z",
  updatedAt: "2026-09-30T00:00:00Z",
};
const item: StaffPackage = {
  id: "package-1",
  name: "Family stay",
  slug: "family-stay",
  shortDescription: "A family getaway",
  description: "Original description",
  type: "OVERNIGHT",
  pricingMode: "FIXED",
  basePrice: "5000.00",
  additionalGuestPrice: "750.00",
  includedGuests: 4,
  maxGuests: 6,
  status: "ACTIVE",
  requirements: [{ accommodationType: room, quantity: 2 }],
  inclusions: ["Breakfast", "Pool access"],
  images: [],
  createdAt: "2026-09-30T00:00:00Z",
  updatedAt: "2026-09-30T00:00:00Z",
};

function renderForm(onSubmit = vi.fn().mockResolvedValue(item)) {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(
    <PackageFormDialog
      title="Edit package"
      item={item}
      typeOptions={[room]}
      typeOptionsError={null}
      onClose={onClose}
      onSubmit={onSubmit}
      onSaved={onSaved}
    />,
  );
  return { onSubmit, onSaved, onClose };
}
afterEach(cleanup);

describe("simplified package form", () => {
  it("places accommodations beside details on desktop and images below both columns", () => {
    renderForm();
    const details = screen.getByRole("heading", {
      name: "Package details",
    }).parentElement;
    const rooms = screen.getByRole("heading", {
      name: "Accommodations",
    }).parentElement;
    const images = screen
      .getByRole("heading", { name: "Images" })
      .closest("section")?.parentElement;
    expect(details?.parentElement).toHaveClass(
      "grid",
      "lg:grid-cols-2",
      "gap-6",
    );
    expect(rooms?.parentElement).toBe(details?.parentElement);
    expect(images?.parentElement).toBe(details?.parentElement);
    expect(images).toHaveClass("lg:col-span-2");
  });
  it("uses clear section headings with optional copy collapsed and compact capacity feedback", () => {
    renderForm();
    expect(
      screen.getByRole("heading", { name: "Package details" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Pricing & guest limits" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Accommodations" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Images" })).toBeInTheDocument();
    expect(
      screen.getByText("Descriptions & inclusions").closest("details"),
    ).not.toHaveAttribute("open");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Selected rooms fit 8 guests · Maximum guests: 6.",
    );
    expect(screen.queryByText("Total Room Capacity")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Gallery" }),
    ).not.toBeInTheDocument();
  });

  it("shows a no-changes message without submitting or closing", () => {
    const { onSubmit, onSaved, onClose } = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Save package" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No changes were made.",
    );
  });

  it("preserves saved optional fields and room quantities when submitting an edit", async () => {
    const { onSubmit, onSaved } = renderForm();
    fireEvent.change(
      screen.getByRole("spinbutton", { name: "Maximum guests" }),
      { target: { value: "7" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save package" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: item.name,
          slug: item.slug,
          description: item.description,
          shortDescription: item.shortDescription,
          inclusions: item.inclusions,
          requirements: [{ accommodationTypeId: room.id, quantity: 2 }],
          maxGuests: 7,
          basePrice: "5000.00",
        }),
      ),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  });

  it("continues to show capacity shortages and prevents invalid submissions", async () => {
    const { onSubmit } = renderForm();
    fireEvent.change(
      screen.getByRole("spinbutton", { name: "Family room quantity" }),
      { target: { value: "1" } },
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Add capacity for 2 more guests.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Save package" }));
    expect(
      await screen.findByText(
        /Maximum guests \(6\) exceeds total room capacity \(4\)/,
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("opens optional copy when the backend returns a field error", async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiRequestError({
        status: 422,
        message: "Invalid package",
        body: {
          statusCode: 422,
          message: "Invalid package",
          errors: [
            {
              code: "invalid",
              message: "Please revise the description",
              path: ["description"],
            },
          ],
        },
      }),
    );
    renderForm(onSubmit);
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), {
      target: { value: "Updated description" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save package" }));
    expect(
      await screen.findByText("Please revise the description"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Descriptions & inclusions").closest("details"),
    ).toHaveAttribute("open");
  });
});
