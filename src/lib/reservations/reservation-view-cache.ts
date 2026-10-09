import { listReservations } from "./reservations-api";
import type { ReservationList, ReservationListQuery } from "./types";

const freshnessMs = 60_000;
interface Entry {
  result?: ReservationList;
  loadedAt?: number;
  pending?: Promise<ReservationList>;
}

/** Route-instance cache: pagination, filters and month ranges remain distinct. */
export function createReservationViewCache(load = listReservations) {
  const entries = new Map<string, Entry>();
  const keyFor = (query: ReservationListQuery, allPages: boolean) =>
    JSON.stringify([
      Object.entries(query)
        .filter(([, value]) => value !== undefined)
        .sort(([a], [b]) => a.localeCompare(b)),
      allPages,
    ]);
  function peek(query: ReservationListQuery, allPages = false) {
    const entry = entries.get(keyFor(query, allPages));
    return entry?.result && Date.now() - (entry.loadedAt ?? 0) < freshnessMs
      ? entry.result
      : undefined;
  }
  function read(
    query: ReservationListQuery,
    allPages = false,
  ): Promise<ReservationList> {
    const key = keyFor(query, allPages);
    const cached = peek(query, allPages);
    if (cached) return Promise.resolve(cached);
    const current = entries.get(key);
    if (current?.pending) return current.pending;
    const entry: Entry = {};
    entries.set(key, entry);
    while (entries.size > 20) entries.delete(entries.keys().next().value!);
    entry.pending = (async () => {
      try {
        const first = await load(query);
        let result = first;
        if (allPages && first.pagination.totalPages > 1) {
          const data = [...first.data];
          for (let page = 2; page <= first.pagination.totalPages; page++)
            data.push(...(await load({ ...query, page })).data);
          result = {
            ...first,
            data: [...new Map(data.map((item) => [item.id, item])).values()],
          };
        }
        if (entries.get(key) === entry) {
          entry.result = result;
          entry.loadedAt = Date.now();
          entry.pending = undefined;
        }
        return result;
      } catch (error) {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      }
    })();
    return entry.pending;
  }
  return { peek, read, clear: () => entries.clear() };
}
