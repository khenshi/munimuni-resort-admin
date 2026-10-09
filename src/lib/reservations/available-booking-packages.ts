import { getPublicPackageAvailability } from "@/lib/catalog/public-catalog-api";
import type {
  PublicPackage,
  PublicReservationQuoteInput,
} from "@/lib/catalog/types";

export async function loadAvailableBookingPackages(
  packages: PublicPackage[],
  input: Omit<PublicReservationQuoteInput, "packageId">,
  signal: AbortSignal,
): Promise<PublicPackage[]> {
  const available = new Set<string>();
  let next = 0;
  // Bound simultaneous reads while retaining catalog order. Failed checks are
  // reported, rather than silently presenting an incomplete availability list.
  await Promise.all(
    Array.from({ length: Math.min(4, packages.length) }, async () => {
      while (next < packages.length && !signal.aborted) {
        const item = packages[next++];
        const result = await getPublicPackageAvailability(
          item.slug,
          input,
          signal,
        );
        if (result.available) available.add(item.id);
      }
    }),
  );
  return packages.filter((item) => available.has(item.id));
}
