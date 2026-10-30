// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LeaveCancelDialog } from "@/app/(dashboard)/hris/components/leave-cancel-dialog";
import { ApiRequestError } from "@/lib/api";
import type { HrisLeave } from "@/lib/hris";

const mocks = vi.hoisted(() => ({
  cancelLeave: vi.fn(),
  withdrawMyLeave: vi.fn(),
}));
vi.mock("@/lib/hris", () => mocks);

const leave: HrisLeave = {
  id: "leave-1",
  staffId: "staff-1",
  from: "2026-10-30",
  to: "2026-10-31",
  reason: "Family visit",
  requestedBy: "user-1",
  status: "PENDING",
  reviewedBy: null,
  reviewReason: null,
  createdAt: "2026-10-29T00:00:00Z",
};
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

function show(selfService = false, record = leave) {
  const onClose = vi.fn();
  const onCancelled = vi.fn();
  render(
    <LeaveCancelDialog
      leave={record}
      selfService={selfService}
      onClose={onClose}
      onCancelled={onCancelled}
    />,
  );
  return { onClose, onCancelled };
}

it.each(["Keep request", "Close", "Escape", "Backdrop"])(
  "dismisses withdrawal with %s without sending it",
  (action) => {
    const { onClose } = show(true);
    if (action === "Escape") fireEvent.keyDown(document, { key: "Escape" });
    else if (action === "Backdrop")
      fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
    else fireEvent.click(screen.getByRole("button", { name: action }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(mocks.withdrawMyLeave).not.toHaveBeenCalled();
    expect(mocks.cancelLeave).not.toHaveBeenCalled();
  },
);

it("withdraws without a reason only on explicit confirmation", async () => {
  const { onCancelled } = show(true);
  fireEvent.click(screen.getByRole("button", { name: "Withdraw request" }));
  await waitFor(() => expect(onCancelled).toHaveBeenCalledOnce());
  expect(mocks.withdrawMyLeave).toHaveBeenCalledExactlyOnceWith(
    "leave-1",
    undefined,
  );
  expect(mocks.cancelLeave).not.toHaveBeenCalled();
});

it("requires a cancellation reason and trims the submitted text", async () => {
  const { onCancelled } = show();
  const submit = screen.getByRole("button", { name: "Cancel request" });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "  Dates changed  " },
  });
  fireEvent.click(submit);
  await waitFor(() => expect(onCancelled).toHaveBeenCalledOnce());
  expect(mocks.cancelLeave).toHaveBeenCalledExactlyOnceWith("leave-1", {
    reason: "Dates changed",
  });
});

it("guards duplicate submissions and dismissal while saving", async () => {
  let resolve!: () => void;
  mocks.withdrawMyLeave.mockReturnValue(
    new Promise<void>((done) => {
      resolve = done;
    }),
  );
  const { onClose } = show(true);
  const form = screen.getByRole("dialog").querySelector("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Keep request" })).toBeDisabled();
  expect(mocks.withdrawMyLeave).toHaveBeenCalledOnce();
  resolve();
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it("keeps the entered reason and shows a staff-facing error after failure", async () => {
  mocks.cancelLeave.mockRejectedValueOnce(
    new ApiRequestError({
      status: 403,
      message: "Insufficient HRIS permissions",
    }),
  );
  const { onClose } = show();
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Dates changed" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You do not have permission to perform this team action.",
  );
  expect(screen.getByRole("textbox")).toHaveValue("Dates changed");
  expect(screen.getByRole("button", { name: "Cancel request" })).toBeEnabled();
  expect(onClose).not.toHaveBeenCalled();
});

it("explains that cancelling approved leave does not restore released shifts", () => {
  show(false, { ...leave, status: "APPROVED" });
  expect(
    screen.getByText(/does not restore released shifts/),
  ).toBeInTheDocument();
});
