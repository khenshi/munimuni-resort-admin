import { FrontDeskView } from "./components/front-desk-view";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  const { action } = await searchParams;
  const initialView =
    action === "check-out"
      ? "Active stays"
      : action === "walk-in"
        ? "Walk-ins"
        : "Arrivals";
  return <FrontDeskView initialView={initialView} />;
}
