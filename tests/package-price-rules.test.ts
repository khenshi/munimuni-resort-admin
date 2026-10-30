import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "@/lib/api";
import {
  createPackagePriceRule,
  listPackagePriceRules,
  updatePackagePriceRule,
} from "@/lib/packages/price-rules-api";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiRequest: request,
}));

const rule = {
  id: "rule-1",
  packageId: "package-1",
  name: "Holiday rate",
  unit: "PER_NIGHT",
  amount: "6500.00",
  kind: "DATE_RANGE",
  startDate: "2026-12-20",
  endDate: "2027-01-05",
  dayOfWeek: null,
  status: "ACTIVE",
  createdAt: "2026-10-29T00:00:00.000Z",
  updatedAt: "2026-10-29T00:00:00.000Z",
};

afterEach(() => vi.resetAllMocks());

describe("package price-rule API", () => {
  it("lists rules from the nested package route", async () => {
    request.mockResolvedValue({ data: [rule] });

    await expect(listPackagePriceRules("package-1")).resolves.toEqual([rule]);
    expect(request).toHaveBeenCalledWith("/packages/package-1/price-rules");
  });

  it("creates a rule without calculating any payable total", async () => {
    request.mockResolvedValue(rule);

    await createPackagePriceRule("package-1", {
      name: "Holiday rate",
      unit: "PER_NIGHT",
      amount: "6500.00",
      kind: "DATE_RANGE",
      startDate: "2026-12-20",
      endDate: "2027-01-05",
      dayOfWeek: null,
    });

    expect(request).toHaveBeenCalledWith(
      "/packages/package-1/price-rules",
      expect.objectContaining({ method: "POST" }),
    );
    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual(
      expect.objectContaining({ amount: "6500.00", kind: "DATE_RANGE" }),
    );
  });

  it("patches deactivation with the backend-required reason", async () => {
    request.mockResolvedValue({ ...rule, status: "INACTIVE" });

    await updatePackagePriceRule("package-1", "rule-1", {
      status: "INACTIVE",
      reason: "Season ended",
    });

    expect(request).toHaveBeenCalledWith(
      "/packages/package-1/price-rules/rule-1",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
      status: "INACTIVE",
      reason: "Season ended",
    });
  });

  it("rejects malformed money returned by the backend", async () => {
    request.mockResolvedValue({ ...rule, amount: "6500" });

    await expect(listPackagePriceRules("package-1")).rejects.toBeInstanceOf(
      ApiRequestError,
    );
  });
});
