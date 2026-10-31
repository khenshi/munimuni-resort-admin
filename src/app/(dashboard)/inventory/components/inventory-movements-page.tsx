"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, PageHeader } from "@/components/ui";
import {
  listHousekeepingMaterials,
  type HousekeepingMaterial,
} from "@/lib/housekeeping";
import { MaterialMovementsView } from "./material-movements-view";
import { InventorySectionNav } from "./inventory-section-nav";

export function InventoryMovementsPage() {
  const [materials, setMaterials] = useState<HousekeepingMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const first = await listHousekeepingMaterials({ page: 1, limit: 100 });
      const pages = await Promise.all(
        Array.from(
          { length: Math.max(0, first.pagination.totalPages - 1) },
          (_, index) =>
            listHousekeepingMaterials({ page: index + 2, limit: 100 }),
        ),
      );
      setMaterials([first, ...pages].flatMap((result) => result.data));
    } catch {
      setError("Materials could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMaterials();
  }, [loadMaterials]);

  return (
    <div>
      <PageHeader
        title="Inventory movements"
        description="Record and audit authorized housekeeping stock movements."
      />
      <InventorySectionNav active="movements" />
      {error ? (
        <div className="flex min-h-52 flex-col items-center justify-center gap-4 text-center">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void loadMaterials()}
          >
            Retry
          </Button>
        </div>
      ) : loading ? (
        <p
          role="status"
          className="py-20 text-center text-sm text-muted-foreground"
        >
          Loading inventory materials…
        </p>
      ) : (
        <MaterialMovementsView
          materials={materials}
          onMovementRecorded={loadMaterials}
        />
      )}
    </div>
  );
}
