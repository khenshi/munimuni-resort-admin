import { FrontDeskView } from "./components/front-desk-view";
import type { FrontDeskAction } from "./components/front-desk-dialog";

const supportedActions: FrontDeskAction[] = [
  "walk-in",
  "check-in",
  "check-out",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  const { action } = await searchParams;
  const initialAction = supportedActions.includes(action as FrontDeskAction)
    ? (action as FrontDeskAction)
    : null;

  return <FrontDeskView initialAction={initialAction} />;
}
