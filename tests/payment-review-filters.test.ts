import { describe, expect, it, vi } from "vitest";
import { filterReviewList } from "@/lib/payments/filter-review-list";
const items = [
  {
    id: "one",
    method: "CASH",
    submittedAt: "2026-10-08T15:59:00Z",
    name: "Guest",
  },
  {
    id: "two",
    method: "CASH",
    submittedAt: "2026-10-09T15:59:00Z",
    name: "Guest",
  },
  {
    id: "three",
    method: "CASH",
    submittedAt: "2026-10-09T16:00:00Z",
    name: "Guest",
  },
];
describe("Review filters with existing endpoints", () => {
  it("finds matches on later pages and applies inclusive Manila dates", async () => {
    const load = vi.fn(async (_status, page: number) => ({
      data: page === 1 ? [items[0]] : [items[1], items[2]],
      pagination: { page, limit: 100, total: 3, totalPages: 2 },
    }));
    const result = await filterReviewList(
      {
        status: "PENDING",
        search: "guest",
        method: "CASH",
        from: "2026-10-09",
        to: "2026-10-09",
        page: 1,
        limit: 10,
      },
      ["PENDING"],
      load,
      (item) => [item.name],
    );
    expect(load).toHaveBeenCalledWith("PENDING", 2, 100);
    expect(result.data.map((item) => item.id)).toEqual(["two"]);
    expect(result.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });
  it("uses only supported status values for all-status reads and keeps unfiltered pagination remote", async () => {
    const load = vi.fn(async (status, page: number, limit: number) => ({
      data: [{ ...items[1], id: status }],
      pagination: { page, limit, total: 1, totalPages: 1 },
    }));
    const result = await filterReviewList(
      { status: "ALL", page: 1, limit: 10 },
      ["PENDING", "APPROVED"],
      load,
      (item) => [item.name],
    );
    expect(load).toHaveBeenCalledWith("PENDING", 1, 100);
    expect(load).toHaveBeenCalledWith("APPROVED", 1, 100);
    expect(result.pagination.total).toBe(2);
    load.mockClear();
    await filterReviewList(
      { status: "PENDING", page: 3, limit: 10 },
      ["PENDING"],
      load,
      (item) => [item.name],
    );
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith("PENDING", 3, 10);
  });
});
