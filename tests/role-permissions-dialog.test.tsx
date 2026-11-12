// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RolePermissionsDialog } from "@/app/(dashboard)/staff-access/components/role-permissions-dialog";
import type { PermissionOption, RoleOption } from "@/lib/staff/types";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/lib/staff/staff-api", () => ({ updateRolePermissions: mocks.save }));
const roles: RoleOption[] = [
  {
    key: "SUPERADMIN",
    name: "Superadmin",
    description: null,
    permissions: ["roles:update"],
  },
  {
    key: "ADMIN",
    name: "Admin",
    description: null,
    permissions: ["equipment:read", "guests:read", "legacy:read"],
  },
  {
    key: "FRONT_DESK",
    name: "Front desk",
    description: null,
    permissions: ["guests:read"],
  },
];
const options: PermissionOption[] = [
  { key: "equipment:create", description: "Add rental assets" },
  { key: "equipment:read", description: "Browse rental inventory" },
  { key: "guests:read", description: "View guest profiles" },
  { key: "guests:update", description: "Correct guest profiles" },
];
function setup(permissionOptions = options, expandGroups = true) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  render(
    <RolePermissionsDialog
      roles={roles}
      permissionOptions={permissionOptions}
      onClose={onClose}
      onSaved={onSaved}
    />,
  );
  if (expandGroups) {
    screen
      .getByRole("dialog")
      .querySelectorAll("summary")
      .forEach((summary) => {
        fireEvent.click(summary);
      });
  }
  return { onClose, onSaved };
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.save.mockResolvedValue(roles[1]);
});
afterEach(cleanup);

describe("role permissions presentation", () => {
  it("starts groups collapsed and lets staff expand them", () => {
    setup(options, false);
    const group = screen.getByText("Equipment").closest("details");
    expect(group).not.toHaveAttribute("open");
    expect(screen.getByText("equipment:read")).not.toBeVisible();
    fireEvent.click(screen.getByText("Equipment"));
    expect(group).toHaveAttribute("open");
    expect(screen.getByText("equipment:read")).toBeVisible();
  });
  it("groups readable permissions, shows impact, and disables unchanged saving", () => {
    setup();
    expect(screen.getByText("Equipment")).toBeVisible();
    expect(screen.getByText("Guests")).toBeVisible();
    expect(screen.getAllByText("1 of 2 enabled")).toHaveLength(2);
    expect(
      screen.getByRole("checkbox", { name: "View equipment" }),
    ).toBeChecked();
    expect(screen.getByText("equipment:read")).toBeVisible();
    expect(screen.getByText(/Saving signs out staff/)).toBeVisible();
    expect(screen.getByText("No pending changes")).toBeVisible();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(
      screen.queryByRole("option", { name: "Superadmin" }),
    ).not.toBeInTheDocument();
  });
  it("searches keys, descriptions, and module names", () => {
    setup();
    const search = screen.getByRole("searchbox", {
      name: "Search permissions",
    });
    fireEvent.change(search, { target: { value: "equipment:create" } });
    expect(
      screen.getByRole("checkbox", { name: "Create equipment" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("checkbox", { name: "View equipment" }),
    ).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: "Correct guest" } });
    fireEvent.click(screen.getByText("Guests"));
    expect(
      screen.getByRole("checkbox", { name: "Update guests" }),
    ).toBeVisible();
    fireEvent.change(search, { target: { value: "nothing matches" } });
    expect(
      screen.getByText("No permissions match your search or filter."),
    ).toBeVisible();
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("filters by selection without changing the saved permissions", () => {
    setup();
    const filter = screen.getByRole("combobox", { name: "Filter permissions" });
    fireEvent.change(filter, { target: { value: "enabled" } });
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(screen.getByRole("checkbox", { name: "View guests" })).toBeChecked();
    fireEvent.change(filter, { target: { value: "disabled" } });
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(
      screen.getByRole("checkbox", { name: "Update guests" }),
    ).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
  it("limits bulk controls to the module and shown permissions, preserving unknown keys", async () => {
    const { onSaved } = setup();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "equipment:create" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Select shown Equipment permissions",
      }),
    );
    expect(screen.getByText("1 added · 0 removed")).toBeVisible();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    expect(
      screen.getByRole("checkbox", { name: "View equipment" }),
    ).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "View guests" })).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Update guests" }),
    ).not.toBeChecked();
    fireEvent.click(
      screen.getByRole("button", { name: "Clear all Equipment permissions" }),
    );
    expect(screen.getByText("0 added · 1 removed")).toBeVisible();
    expect(screen.getByText("legacy:read")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith("ADMIN", [
        "guests:read",
        "legacy:read",
      ]),
    );
    expect(onSaved).toHaveBeenCalledWith(roles[1]);
  });
  it("resets changes to the chosen role and allows reverting a toggle", () => {
    setup();
    fireEvent.click(screen.getByRole("checkbox", { name: "Update guests" }));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
    fireEvent.change(screen.getByRole("combobox", { name: /Role/ }), {
      target: { value: "FRONT_DESK" },
    });
    expect(
      screen.getByRole("checkbox", { name: "View equipment" }),
    ).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "View guests" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Update guests" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Update guests" }));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
  it("retains edits on failure and allows retry", async () => {
    mocks.save.mockRejectedValueOnce(
      new ApiRequestError({ status: 403, message: "Permission denied." }),
    );
    setup();
    fireEvent.click(screen.getByRole("checkbox", { name: "Create equipment" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Permission denied.",
    );
    expect(
      screen.getByRole("checkbox", { name: "Create equipment" }),
    ).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
  });
  it("prevents role changes, dismissal, and duplicate saves during submission", async () => {
    let finish!: (role: RoleOption) => void;
    mocks.save.mockReturnValue(
      new Promise<RoleOption>((resolve) => {
        finish = resolve;
      }),
    );
    const { onClose } = setup();
    fireEvent.click(screen.getByRole("checkbox", { name: "Create equipment" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("combobox", { name: /Role/ })).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: "Create equipment" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();
    expect(mocks.save).toHaveBeenCalledTimes(1);
    finish(roles[1]);
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Role/ })).toBeEnabled(),
    );
  });
  it("shows an empty catalog without removing unknown assignments", () => {
    setup([]);
    expect(
      screen.getByText("No assignable permissions are available."),
    ).toBeVisible();
    expect(screen.getByText("legacy:read")).toBeVisible();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
});
