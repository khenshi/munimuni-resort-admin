import { describe, expect, it } from "vitest";
import {
  overviewDateRange,
  groupTrendWeeks,
} from "@/app/(dashboard)/payments/components/overview-presentation";
describe("Overview presentation", () => {
  it("uses Manila dates across UTC midnight and Monday week boundaries", () => {
    const now = new Date("2026-10-25T17:00:00Z");
    expect(overviewDateRange("year", now)).toEqual({
      from: "2026-01-01",
      to: "2026-10-26",
    });
    expect(overviewDateRange("today", now)).toEqual({
      from: "2026-10-26",
      to: "2026-10-26",
    });
    expect(overviewDateRange("week", now)).toEqual({
      from: "2026-10-26",
      to: "2026-10-26",
    });
    expect(overviewDateRange("month", now)).toEqual({
      from: "2026-10-01",
      to: "2026-10-26",
    });
    expect(overviewDateRange("week", new Date("2026-11-01T00:00:00Z"))).toEqual(
      { from: "2026-10-26", to: "2026-11-01" },
    );
  });
  it("groups daily values into Monday weeks with exact cents, negative net values and no invented days", () => {
    const daily = [
      {
        bucket: "2026-10-01",
        moneyReceived: "0.10",
        refundsPaid: "0.30",
        netRevenue: "-0.20",
        paymentCount: 1,
        refundCount: 1,
      },
      {
        bucket: "2026-10-04",
        moneyReceived: "0.20",
        refundsPaid: "0.00",
        netRevenue: "0.20",
        paymentCount: 1,
        refundCount: 0,
      },
      {
        bucket: "2026-10-05",
        moneyReceived: "100000000000000.01",
        refundsPaid: "0.00",
        netRevenue: "100000000000000.01",
        paymentCount: 1,
        refundCount: 0,
      },
    ];
    const result = groupTrendWeeks(daily);
    expect(result).toEqual([
      {
        bucket: "2026-09-28",
        moneyReceived: "0.30",
        refundsPaid: "0.30",
        netRevenue: "0.00",
        paymentCount: 2,
        refundCount: 1,
      },
      { ...daily[2], bucket: "2026-10-05" },
    ]);
    expect(daily[0].bucket).toBe("2026-10-01");
    expect(groupTrendWeeks([])).toEqual([]);
  });
});
