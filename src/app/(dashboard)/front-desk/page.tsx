import { FrontDeskView } from "./components/front-desk-view";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    action?: string;
    view?: string;
    page?: string;
    limit?: string;
  }>;
}) {
  const { action, view, page, limit } = await searchParams;
  const initialView =
    view === "Arrivals" ||
    view === "Active stays" ||
    view === "Overdue stays" ||
    view === "Walk-ins"
      ? view
      : action === "check-out"
        ? "Active stays"
        : action === "walk-in"
          ? "Walk-ins"
          : "Arrivals";
  return (
    <FrontDeskView
      initialView={initialView}
      initialPage={
        Number.isSafeInteger(Number(page)) ? Math.max(1, Number(page)) : 1
      }
      initialLimit={
        [10, 20, 50].includes(Number(limit)) ? Number(limit) : undefined
      }
    />
  );
}
