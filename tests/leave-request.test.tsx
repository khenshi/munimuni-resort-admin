// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LeavePanel } from "@/app/(dashboard)/hris/components/leave-panel";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  createLeave: vi.fn(),
  createMyLeave: vi.fn(),
  listLeaves: vi.fn(),
  listStaffProfiles: vi.fn(),
}));
vi.mock("@/lib/hris", async (original) => ({
  ...(await original<typeof import("@/lib/hris")>()),
  ...mocks,
}));
const staff = [
  {
    id: "staff-1",
    firstName: "Mara",
    lastName: "Reyes",
    employeeNumber: "EMP-001",
  },
];
function view(canManage = true) {
  return render(
    <LeavePanel departments={[]} canManage={canManage} canApprove={false} />,
  );
}
async function open() {
  const trigger = screen.getByRole("button", { name: "Request leave" });
  await waitFor(() => expect(trigger).toBeEnabled());
  fireEvent.click(trigger);
  return screen.getByRole("dialog", { name: "Request leave" });
}
function fill(dialog: HTMLElement) {
  const scope = within(dialog);
  fireEvent.change(scope.getByLabelText(/^Staff\*/), {
    target: { value: "staff-1" },
  });
  fireEvent.change(scope.getByLabelText(/^From\*/), {
    target: { value: "2026-10-10" },
  });
  fireEvent.change(scope.getByLabelText(/^To\*/), {
    target: { value: "2026-10-12" },
  });
  fireEvent.change(scope.getByLabelText(/^Reason\*/), {
    target: { value: " Family trip " },
  });
  return scope;
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => {
  vi.resetAllMocks();
  mocks.listLeaves.mockResolvedValue([]);
  mocks.listStaffProfiles.mockResolvedValue({ data: staff });
});
it("opens only on demand, cancels without submission and resets a new form", async () => {
  view();
  expect(screen.queryByLabelText("Reason")).not.toBeInTheDocument();
  const dialog = await open();
  const scope = fill(dialog);
  fireEvent.click(scope.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(mocks.createLeave).not.toHaveBeenCalled();
  const next = await open();
  expect(within(next).getByLabelText(/^Reason\*/)).toHaveValue("");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("preserves permission gates", async () => {
  view(false);
  await screen.findByText("No leave requests");
  expect(
    screen.queryByRole("button", { name: "Request leave" }),
  ).not.toBeInTheDocument();
});
it("submits once, blocks dismissal while saving and reloads the table after success", async () => {
  let resolve!: () => void;
  mocks.createLeave.mockImplementation(() =>
    new Promise<void>((done) => {
      resolve = () => done();
    }).then(() => ({ status: "PENDING" })),
  );
  view();
  const dialog = await open();
  const scope = fill(dialog);
  const form = dialog.querySelector("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(mocks.createLeave).toHaveBeenCalledTimes(1);
  expect(mocks.createLeave).toHaveBeenCalledWith({
    staffId: "staff-1",
    from: "2026-10-10",
    to: "2026-10-12",
    reason: "Family trip",
  });
  expect(scope.getByRole("button", { name: "Cancel" })).toBeDisabled();
  fireEvent.click(scope.getByRole("button", { name: "Close" }));
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.mouseDown(dialog.parentElement!);
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  resolve();
  await screen.findByText("Leave request submitted for review.");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(mocks.listLeaves).toHaveBeenCalledTimes(2);
});
it("retains entered data and backend errors for retry inside the dialog", async () => {
  mocks.createLeave.mockRejectedValueOnce(
    new ApiRequestError({
      message: "Invalid leave range",
      status: 400,
      requestId: "req-leave",
    }),
  );
  view();
  const dialog = await open();
  const scope = fill(dialog);
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() =>
    expect(scope.getByRole("alert")).toHaveTextContent("Invalid leave range"),
  );
  expect(scope.getByRole("alert")).toHaveTextContent("req-leave");
  expect(scope.getByLabelText(/^Reason\*/)).toHaveValue(" Family trip ");
  expect(scope.getByRole("button", { name: "Submit request" })).toBeEnabled();
  fireEvent.change(scope.getByLabelText(/^To\*/), {
    target: { value: "2026-10-09" },
  });
  expect(scope.getByRole("button", { name: "Submit request" })).toBeDisabled();
  fireEvent.submit(dialog.querySelector("form")!);
  expect(mocks.createLeave).toHaveBeenCalledTimes(1);
});

it.each(["APPROVED", "PENDING"])(
  "routes a selected own profile through self-service and reports %s",
  async (status) => {
    mocks.listStaffProfiles.mockResolvedValue({
      data: [{ ...staff[0], userId: "current-user" }],
    });
    mocks.createMyLeave.mockResolvedValue({ status });
    render(
      <LeavePanel
        departments={[]}
        canManage
        canApprove={false}
        currentActorId="current-user"
      />,
    );
    const dialog = await open();
    fill(dialog);
    fireEvent.submit(dialog.querySelector("form")!);
    await screen.findByText(
      status === "APPROVED"
        ? "Leave approved."
        : "Leave request submitted for review.",
    );
    expect(mocks.createMyLeave).toHaveBeenCalledExactlyOnceWith({
      from: "2026-10-10",
      to: "2026-10-12",
      reason: "Family trip",
    });
    expect(mocks.createLeave).not.toHaveBeenCalled();
  },
);

it.each(["APPROVED", "PENDING"])(
  "uses the operational route for another employee and displays returned %s status",
  async (status) => {
    mocks.listStaffProfiles.mockResolvedValue({
      data: [{ ...staff[0], userId: "other-user" }],
    });
    const result = {
      id: "delegated-leave",
      staffId: "staff-1",
      from: "2026-10-10",
      to: "2026-10-12",
      reason: "Family trip",
      requestedBy: "current-user",
      status,
      reviewedBy: status === "APPROVED" ? "current-user" : null,
      reviewReason: null,
      createdAt: "2026-10-01T00:00:00Z",
    };
    mocks.createLeave.mockResolvedValue(result);
    mocks.listLeaves.mockResolvedValueOnce([]).mockResolvedValue([result]);
    render(
      <LeavePanel
        departments={[]}
        canManage
        canApprove
        currentActorId="current-user"
      />,
    );
    const dialog = await open();
    fill(dialog);
    fireEvent.submit(dialog.querySelector("form")!);
    await screen.findByText(
      status === "APPROVED"
        ? "Leave approved."
        : "Leave request submitted for review.",
    );
    await within(
      await screen.findByRole("region", { name: "Leave requests table" }),
    ).findByText(status === "APPROVED" ? "Approved" : "Pending");
    expect(mocks.createLeave).toHaveBeenCalledExactlyOnceWith({
      staffId: "staff-1",
      from: "2026-10-10",
      to: "2026-10-12",
      reason: "Family trip",
    });
    expect(mocks.createMyLeave).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();
  },
);

it.each(["dismiss", "refresh", "filter", "timeout"])(
  "clears success notices on %s and explains requests outside the filters",
  async (action) => {
    mocks.createLeave.mockResolvedValue({ status: "APPROVED" });
    view();
    const dialog = await open();
    fill(dialog);
    fireEvent.change(within(dialog).getByLabelText(/^From/), {
      target: { value: "2100-01-01" },
    });
    fireEvent.change(within(dialog).getByLabelText(/^To/), {
      target: { value: "2100-01-02" },
    });
    vi.useFakeTimers();
    await act(async () => {
      fireEvent.submit(dialog.querySelector("form")!);
    });
    expect(screen.getByText("Leave approved.")).toBeInTheDocument();
    expect(
      screen.getByText(/outside the current date or status filters/),
    ).toBeInTheDocument();
    await act(async () => {
      if (action === "timeout") vi.advanceTimersByTime(8000);
      else if (action === "dismiss")
        fireEvent.click(
          screen.getByRole("button", { name: "Dismiss notification" }),
        );
      else if (action === "refresh")
        fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
      else
        fireEvent.change(
          screen.getByRole("combobox", { name: "Leave status" }),
          { target: { value: "REJECTED" } },
        );
    });
    expect(screen.queryByText("Leave approved.")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/outside the current date or status filters/),
    ).not.toBeInTheDocument();
  },
);
