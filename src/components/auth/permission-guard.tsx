"use client";

import type { ReactNode } from "react";
import { Card, EmptyState } from "@/components/ui";
import { canAccess, type Permission } from "@/lib/auth/permissions";
import { useAuth } from "./auth-provider";

interface PermissionGuardProps {
  permission: Permission;
  requiredRole?: string;
  children: ReactNode;
}

export function PermissionGuard({
  permission,
  requiredRole,
  children,
}: PermissionGuardProps) {
  const { user } = useAuth();

  if (!canAccess(user, permission, requiredRole)) {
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
