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
import { BookingExtraFormDialog } from "@/app/(dashboard)/booking-extras/components/booking-extras-view";
import type {
  BookingExtra,
  CreateBookingExtraInput,
  UpdateBookingExtraInput,
} from "@/lib/booking-extras";

const extra: BookingExtra = {
  id: "b9271c63-36dc-4c1e-adc6-27d58b019ba8",
  name: "Early Check-in",
  slug: "early-check-in",
  description: "Arrive before the standard check-in time.",
  status: "ACTIVE",
  applicablePackageTypes: ["OVERNIGHT"],
  pricingMode: "FLAT",
  price: "500.00",
  maxQuantity: null,
  effect: "EARLY_CHECK_IN",
  earlyCheckInTime: "10:00",
  createdAt: "2026-09-21T00:00:00.000Z",
  updatedAt: "2026-09-21T00:00:00.000Z",
};

afterEach(cleanup);

type BookingExtraSubmit = (
  input: CreateBookingExtraInput | UpdateBookingExtraInput,
) => Promise<BookingExtra>;

function renderForm(item?: BookingExtra) {
  const onSubmit = vi.fn<BookingExtraSubmit>().mockResolvedValue(extra);
  render(
    <BookingExtraFormDialog
      title={item ? "Edit booking extra" : "Add booking extra"}
      extra={item}
      onClose={vi.fn()}
      onSubmit={onSubmit}
      onConflict={vi.fn().mockResolvedValue(undefined)}
      onSaved={vi.fn()}
    />,
  );
  return { onSubmit };
}

describe("booking extra form", () => {
  it("does not require or submit a slug when creating", async () => {
    const { onSubmit } = renderForm();

    expect(
      screen.queryByRole("textbox", { name: "Slug" }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Pool towel" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Price" }), {
      target: { value: "250" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Overnight" }));
    fireEvent.click(screen.getByRole("button", { name: "Create extra" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0]?.[0]).not.toHaveProperty("slug");
  });

  it("keeps the slug editable and submitted when editing", async () => {
    const { onSubmit } = renderForm(extra);

    fireEvent.change(screen.getByRole("textbox", { name: "Slug" }), {
      target: { value: "early-arrival" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ slug: "early-arrival" }),
      ),
    );
  });

  it("shows a no-changes message without submitting an unchanged edit", () => {
    const { onSubmit } = renderForm(extra);

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("No changes were made.");
  });

  it.each([
    ["creating", undefined],
    ["editing", extra],
  ])("accepts only decimal characters when %s", (_mode, item) => {
    renderForm(item);

    const price = screen.getByRole("textbox", { name: "Price" });
    fireEvent.change(price, { target: { value: "12abc.3.4" } });

    expect(price).toHaveValue("12.34");
  });
});
