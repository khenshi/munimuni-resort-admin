import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { GuestsView } from "./components/guests-view";

export default function Page() {
  return (
    <PermissionGuard permission={permissions.guestsRead}>
      <GuestsView />
    </PermissionGuard>
  );
}
