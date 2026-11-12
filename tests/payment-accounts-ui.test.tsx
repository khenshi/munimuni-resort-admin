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
import { PaymentAccountsView } from "@/app/(dashboard)/settings/components/payment-accounts-view";

const mocks = vi.hoisted(() => ({
  user: { id: "staff-1", permissions: ["settings:update"] },
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@/lib/payment-accounts/payment-accounts-api", () => ({
  createPaymentAccount: mocks.create,
  listPaymentAccounts: mocks.list,
  removePaymentAccountQr: mocks.remove,
  updatePaymentAccount: mocks.update,
  uploadPaymentAccountQr: mocks.upload,
}));

const account = {
  id: "6f4341e9-66bf-4e6a-b49f-579c2d4d0368",
  institution: "Example Bank",
  method: "BANK_TRANSFER" as const,
  accountName: "Example Resort",
  accountNumber: "0001234567",
  instructions: null,
  position: 0,
  qr: null,
  isActive: true,
  createdAt: "2026-10-14T00:00:00.000Z",
  updatedAt: "2026-10-14T00:00:00.000Z",
};

const accountWithQr = {
  ...account,
  qr: {
    url: "https://example.com/qr.png",
    width: 320,
    height: 320,
  },
};

afterEach(() => {
  cleanup();
  mocks.user.permissions = ["settings:update"];
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("payment account settings", () => {
  it("shows saved accounts and submits string account numbers", async () => {
    mocks.list.mockResolvedValue([account]);
    mocks.create.mockResolvedValue(account);

    render(<PaymentAccountsView />);
    expect(await screen.findByText("0001234567")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add account" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Institution" }), {
      target: { value: "Example Bank" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Account name" }), {
      target: { value: "Example Resort" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Account number" }), {
      target: { value: "0001234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        institution: "Example Bank",
        method: "BANK_TRANSFER",
        accountName: "Example Resort",
        accountNumber: "0001234567",
        instructions: null,
        position: 0,
        isActive: true,
      }),
    );
  });

  it("hides account mutations without settings:update", async () => {
    mocks.user.permissions = [];
    mocks.list.mockResolvedValue([account]);

    render(<PaymentAccountsView />);
    expect(await screen.findByText("0001234567")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add account" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
  });

  it("opens the QR preview and keeps QR mutations inside it", async () => {
    mocks.list.mockResolvedValue([accountWithQr]);

    render(<PaymentAccountsView />);
    expect(await screen.findByText("0001234567")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View QR" }));

    expect(
      screen.getByRole("dialog", { name: "Example Bank QR code" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Example Bank QR payment code" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Replace QR" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove QR" }),
    ).toBeInTheDocument();
  });

  it("uploads a replacement from the QR preview", async () => {
    mocks.list.mockResolvedValue([accountWithQr]);

    render(<PaymentAccountsView />);
    expect(await screen.findByText("0001234567")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View QR" }));

    const file = new File(["replacement"], "replacement.png", {
      type: "image/png",
    });
    fireEvent.change(screen.getByLabelText("Replace QR for Example Bank"), {
      target: { files: [file] },
    });

    await waitFor(() =>
      expect(mocks.upload).toHaveBeenCalledWith(account.id, file),
    );
  });

  it("confirms QR removal from the preview", async () => {
    mocks.list.mockResolvedValue([accountWithQr]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<PaymentAccountsView />);
    expect(await screen.findByText("0001234567")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View QR" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove QR" }));

    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(account.id));
    expect(confirm).toHaveBeenCalledWith("Remove this public QR image?");
  });
});
