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
import { AuditLogsView } from "@/app/(dashboard)/audit-logs/components/audit-logs-view";
import { listAuditLogs } from "@/lib/audit/audit-api";

vi.mock("@/lib/audit/audit-api", () => ({
  listAuditLogs: vi.fn(),
}));

afterEach(cleanup);

describe("audit log details", () => {
  it("renders recorded details as readable fields instead of raw JSON", async () => {
    vi.mocked(listAuditLogs).mockResolvedValue({
      data: [
        {
          id: "5acaf02e-6d79-43ad-be2e-73438ec81da7",
          actor: null,
          action: "checkout_hold.created",
          targetType: "CHECKOUT_HOLD",
          targetId: "86d38a39-43c0-4214-a936-74c80377af1a",
          targetLabel: "STAFF-HOLD-06145CC18D07A7B8",
          details: {
            expiresAt: "2026-11-13T07:15:30.057Z",
            reference: "STAFF-HOLD-06145CC18D07A7B8",
            reservationId: "a397bdf8-32ec-4d98-a6a8-48d93564934c",
          },
          detailLabels: { reservationId: "MUNI-2026-0001" },
          ipAddress: "172.20.0.4",
          userAgent: "Mozilla/5.0",
          createdAt: "2026-11-13T07:05:30.057Z",
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    render(<AuditLogsView />);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Inspect" }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Inspect" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Expires At");
    expect(dialog).toHaveTextContent("Nov 13, 2026, 3:15:30 PM");
    expect(dialog).toHaveTextContent("Reference");
    expect(dialog).toHaveTextContent("STAFF-HOLD-06145CC18D07A7B8");
    expect(dialog).toHaveTextContent("Target");
    expect(dialog).toHaveTextContent("MUNI-2026-0001");
    expect(dialog).not.toHaveTextContent(
      "a397bdf8-32ec-4d98-a6a8-48d93564934c",
    );
    expect(dialog.querySelector("pre")).not.toBeInTheDocument();
  });
});
