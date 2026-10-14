import type { PaymentListFilters } from "./types";

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};
type ReviewQuery = PaymentListFilters & {
  status?: string;
  page?: number;
  limit?: number;
};

/** Existing review endpoints expose status and pagination only. Filter complete
 * results locally instead of searching just the visible page. */
export async function filterReviewList<
  T extends { id: string; method: string | null; submittedAt: string },
>(
  query: ReviewQuery,
  statuses: string[],
  load: (
    status: string | undefined,
    page: number,
    limit: number,
  ) => Promise<{ data: T[]; pagination: Pagination }>,
  searchFields: (item: T) => Array<string | null>,
): Promise<{ data: T[]; pagination: Pagination }> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  if (
    query.status !== "ALL" &&
    !query.search?.trim() &&
    !query.method &&
    !query.from &&
    !query.to
  )
    return load(query.status, page, limit);
  const groups = await Promise.all(
    (query.status === "ALL" ? statuses : [query.status]).map(async (status) => {
      const first = await load(status, 1, 100);
      const all = [...first.data];
      for (let next = 2; next <= first.pagination.totalPages; next++)
        all.push(...(await load(status, next, 100)).data);
      return all;
    }),
  );
  const term = query.search?.trim().toLocaleLowerCase();
  const from = query.from ? Date.parse(`${query.from}T00:00:00+08:00`) : null;
  const until = query.to
    ? Date.parse(`${query.to}T00:00:00+08:00`) + 86400000
    : null;
  const unique = [
    ...new Map(groups.flat().map((item) => [item.id, item])).values(),
  ];
  const filtered = unique
    .filter(
      (item) =>
        (!query.method || item.method === query.method) &&
        (from === null || Date.parse(item.submittedAt) >= from) &&
        (until === null || Date.parse(item.submittedAt) < until) &&
        (!term ||
          searchFields(item).some((value) =>
            value?.toLocaleLowerCase().includes(term),
          )),
    )
    .sort(
      (a, b) =>
        Date.parse(a.submittedAt) - Date.parse(b.submittedAt) ||
        a.id.localeCompare(b.id),
    );
  return {
    data: filtered.slice((page - 1) * limit, page * limit),
    pagination: {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit),
    },
  };
}
