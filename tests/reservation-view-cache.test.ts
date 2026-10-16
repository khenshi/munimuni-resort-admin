import { afterEach, describe, expect, it, vi } from "vitest";
import { createReservationViewCache } from "@/lib/reservations/reservation-view-cache";
import type {
  ReservationList,
  StaffReservation,
} from "@/lib/reservations/types";
const result: ReservationList = {
  data: [],
  pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
};
afterEach(() => vi.restoreAllMocks());
describe("Reservation view cache", () => {
  it("shares in-flight reads and caches results by filters, paging and read scope", async () => {
    let resolve!: (result: ReservationList) => void;
    const load = vi.fn(
      () =>
        new Promise<ReservationList>((done) => {
          resolve = done;
        }),
    );
    const cache = createReservationViewCache(load);
    const query = { page: 1, limit: 10, status: "CONFIRMED" as const };
    const first = cache.read(query);
    const second = cache.read({ ...query });
    expect(first).toBe(second);
    expect(load).toHaveBeenCalledTimes(1);
    resolve(result);
    await first;
    expect(cache.peek(query)).toBe(result);
    await cache.read(query);
    expect(load).toHaveBeenCalledTimes(1);
    expect(cache.peek({ ...query, page: 2 })).toBeUndefined();
    expect(cache.peek({ ...query, status: "CHECKED_IN" })).toBeUndefined();
    expect(cache.peek(query, true)).toBeUndefined();
  });
  it("reads every calendar page rather than limiting the month to 100 bookings", async () => {
    const load = vi.fn(async (query) => ({
      data: [{ id: `booking-${query.page}` } as StaffReservation],
      pagination: { page: query.page!, limit: 100, total: 201, totalPages: 3 },
    }));
    const cache = createReservationViewCache(load);
    const result = await cache.read(
      { page: 1, limit: 100, from: "2026-10-01", to: "2026-10-31" },
      true,
    );
    expect(result.data.map((item) => item.id)).toEqual([
      "booking-1",
      "booking-2",
      "booking-3",
    ]);
    expect(load).toHaveBeenCalledTimes(3);
    expect(result.pagination.total).toBe(201);
  });
  it("expires stale reads and invalidates data after a mutation", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(100_000);
    const load = vi.fn().mockResolvedValue(result);
    const cache = createReservationViewCache(load);
    const query = { page: 1, limit: 10 };
    await cache.read(query);
    now.mockReturnValue(160_001);
    expect(cache.peek(query)).toBeUndefined();
    await cache.read(query);
    expect(load).toHaveBeenCalledTimes(2);
    cache.clear();
    expect(cache.peek(query)).toBeUndefined();
    await cache.read(query);
    expect(load).toHaveBeenCalledTimes(3);
  });
  it("does not cache failed requests or let an old read refill an invalidated cache", async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValue(result);
    const cache = createReservationViewCache(load);
    const query = { page: 1, limit: 10 };
    await expect(cache.read(query)).rejects.toThrow("Unavailable");
    await cache.read(query);
    expect(load).toHaveBeenCalledTimes(2);
    let resolve!: (result: ReservationList) => void;
    load.mockImplementationOnce(
      () =>
        new Promise<ReservationList>((done) => {
          resolve = done;
        }),
    );
    cache.clear();
    const pending = cache.read(query);
    cache.clear();
    resolve(result);
    await pending;
    expect(cache.peek(query)).toBeUndefined();
  });
});
