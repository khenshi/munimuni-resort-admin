"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Card, PageHeader } from "@/components/ui";
import { navigation } from "@/config/navigation";
import { canAccess } from "@/lib/auth/permissions";

const moduleItems = navigation
  .flatMap((group) => group.items)
  .filter(({ key }) => key !== "dashboard");

export function DashboardOverview() {
  const { user } = useAuth();
  const router = useRouter();
  const visibleModules = moduleItems.filter(
    (item) =>
      !item.permission || canAccess(user, item.permission, item.requiredRole),
  );
  const openFrontDeskAction = (action: "walk-in" | "check-out" | "check-in") =>
    router.push(`/front-desk?action=${action}`);

  return (
    <div>
      <PageHeader title="Operations overview">
        <Button
          variant="secondary"
          onClick={() => openFrontDeskAction("walk-in")}
        >
          Walk-in
        </Button>
        <Button
          variant="secondary"
          onClick={() => openFrontDeskAction("check-out")}
        >
          Check out
        </Button>
        <Button onClick={() => openFrontDeskAction("check-in")}>
          Check in
        </Button>
      </PageHeader>
      <div className="grid gap-5">
        <Card title="Modules">
          <nav aria-label="Dashboard modules" className="-m-2">
            {visibleModules.map(({ href, icon: Icon, key, label }) => (
              <Link
                key={key}
                href={href}
                className="group flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-border-soft focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1 font-medium text-foreground">
                  {label}
                </span>
                <span className="text-xs text-muted-foreground">
                  {key === "staff-access" || key === "audit-logs"
                    ? "Connected"
                    : "Not connected"}
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  size={16}
                />
              </Link>
            ))}
          </nav>
        </Card>
      </div>
    </div>
  );
}
