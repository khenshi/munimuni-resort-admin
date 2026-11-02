"use client";

import { redirect } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";

export default function Page() {
  const { user, status } = useAuth();
  if (status !== "authenticated") return null;

  redirect(
    hasPermission(user, permissions.equipmentRead)
      ? "/equipment/types"
      : "/equipment/rentals",
  );
}
