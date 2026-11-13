import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { BookingDetailPage } from "../components/booking-detail-page";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { id } = await params;
  const { returnTo } = await searchParams;
  const destination =
    typeof returnTo === "string" &&
    (/^\/bookings(?:\?|$)/.test(returnTo) ||
      /^\/front-desk(?:\?|$)/.test(returnTo))
      ? returnTo
      : "/bookings";
  return (
    <PermissionGuard permission={permissions.reservationsRead}>
      <BookingDetailPage id={id} returnTo={destination} />
    </PermissionGuard>
  );
}
