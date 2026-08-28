"use client";

import type { ReactNode } from "react";
import { Card, EmptyState } from "@/components/ui";
import {
  canAccess,
  hasAnyPermission,
  type Permission,
} from "@/lib/auth/permissions";
import { useAuth } from "./auth-provider";

interface PermissionGuardProps {
  permission?: Permission;
  anyOf?: readonly Permission[];
  requiredRole?: string;
  children: ReactNode;
}

export function PermissionGuard({
  permission,
  anyOf,
  requiredRole,
  children,
}: PermissionGuardProps) {
  const { user } = useAuth();

  const permitted = permission
    ? canAccess(user, permission, requiredRole)
    : Boolean(
        anyOf?.length &&
        hasAnyPermission(user, anyOf) &&
        (requiredRole === undefined || user?.role === requiredRole),
      );

  if (!permitted) {
    return (
      <Card>
        <EmptyState
          title="Access denied"
          description="Your account does not have permission to view this area. Backend authorization remains authoritative for every protected request."
        />
      </Card>
    );
  }

  return children;
}
