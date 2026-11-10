"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Card,
  Field,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TablePagination,
  DEFAULT_PAGE_SIZE,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { InventoryMovementDialog } from "./inventory-movement-dialog";
import {
  listHousekeepingMaterialBalances,
  listInventoryLocations,
  listHousekeepingMaterials,
  type HousekeepingMaterialBalanceList,
  type HousekeepingInventoryLocation,
  type HousekeepingMaterial,
} from "@/lib/housekeeping";
import { InventoryHeader } from "./inventory-header";
import { InventorySectionNav } from "./inventory-section-nav";

export function InventoryLocationBalancesView() {
  const { user } = useAuth();
  const [action, setAction] = useState<{
    action: "issue" | "return";
    materialId: string;
    locationId: string;
  } | null>(null);
  const [optionsVersion, setOptionsVersion] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [locations, setLocations] = useState<HousekeepingInventoryLocation[]>(
    [],
  );
  const [materials, setMaterials] = useState<HousekeepingMaterial[]>([]);
  const [locationId, setLocationId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [includeZero, setIncludeZero] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const [result, setResult] = useState<HousekeepingMaterialBalanceList | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const response = await listHousekeepingMaterialBalances({
        locationId: locationId || undefined,
        materialId: materialId || undefined,
        includeZero,
        page,
        limit,
      });
      if (current === sequence.current) setResult(response);
    } catch (caught) {
      if (current === sequence.current)
        setError(
          caught instanceof ApiRequestError
            ? caught.message
            : "Stock balances could not be loaded. Try again.",
        );
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [locationId, materialId, includeZero, page, limit]);
  useEffect(() => {
    const requests = sequence;
    void load();
    return () => {
      requests.current++;
    };
  }, [load]);
  useEffect(() => {
    let active = true;
    setLookupError(null);
    async function loadOptions() {
      try {
        const [locations, first] = await Promise.all([
          listInventoryLocations(),
          listHousekeepingMaterials({ page: 1, limit: 100 }),
        ]);
        const rest = await Promise.all(
          Array.from(
            { length: Math.max(0, first.pagination.totalPages - 1) },
            (_, index) =>
              listHousekeepingMaterials({ page: index + 2, limit: 100 }),
          ),
        );
        if (active) {
          setLocations(locations);
          setMaterials([first, ...rest].flatMap((page) => page.data));
        }
      } catch (caught) {
        if (active)
          setLookupError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Filter options could not be loaded. Refresh the page to try again.",
          );
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, [optionsVersion]);
  return (
    <div>
      <InventoryHeader tab="balances" />
      <InventorySectionNav active="balances" />
      {notice && (
        <p
          role="status"
          className="mb-3 rounded-lg bg-primary-soft p-3 text-sm"
        >
          {notice}
        </p>
      )}
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Field label="Location">
          <Select
            value={locationId}
            onChange={(event) => {
              setPage(1);
              setLocationId(event.target.value);
            }}
          >
            <option value="">All locations</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
                {location.accommodationUnit
                  ? ` (${location.accommodationUnit.code})`
                  : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Material">
          <Select
            value={materialId}
            onChange={(event) => {
              setPage(1);
              setMaterialId(event.target.value);
            }}
          >
            <option value="">All materials</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.name} ({material.sku})
              </option>
            ))}
          </Select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeZero}
            onChange={(event) => {
              setPage(1);
              setIncludeZero(event.target.checked);
            }}
          />
          Show zero balances
        </label>
      </div>
      {lookupError && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {lookupError}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
        >
          {error}
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Card
        title="Stock by location"
        action={
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => void load()}
          >
            Refresh
          </Button>
        }
      >
        <Table label="Material balances by location">
          <TableHeader>
            <TableRow>
              <TableHead>Location</TableHead>
              <TableHead>Material</TableHead>
              <TableHead numeric>Physical quantity</TableHead>
              <TableHead numeric>Available for actions</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading || error || !result?.data.length ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-muted-foreground">
                  {loading ? (
                    <span role="status">Loading stock balances...</span>
                  ) : error ? (
                    "Stock balances are unavailable."
                  ) : (
                    "No stock balances match these filters."
                  )}
                </TableCell>
              </TableRow>
            ) : (
              result.data.map((balance) => (
                <TableRow key={balance.id}>
                  <TableCell>{balance.location.name}</TableCell>
                  <TableCell>
                    <span className="font-medium">{balance.material.name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {balance.material.sku}
                    </span>
                  </TableCell>
                  <TableCell numeric>{balance.quantity}</TableCell>
                  <TableCell numeric>{balance.availableQuantity}</TableCell>
                  <TableCell>
                    {balance.material.unit.symbol ?? balance.material.unit.code}
                  </TableCell>
                  <TableCell>
                    {hasPermission(
                      user,
                      balance.location.type === "STOCKROOM"
                        ? permissions.housekeepingInventoryIssue
                        : permissions.housekeepingInventoryReturn,
                    ) && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={
                          !!lookupError ||
                          !materials.length ||
                          balance.availableQuantity === "0"
                        }
                        onClick={() =>
                          setAction({
                            action:
                              balance.location.type === "STOCKROOM"
                                ? "issue"
                                : "return",
                            materialId: balance.material.id,
                            locationId: balance.location.id,
                          })
                        }
                      >
                        {balance.location.type === "STOCKROOM"
                          ? "Issue"
                          : "Return"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {!loading && !error && result && (
          <TablePagination
            page={page}
            pageSize={limit}
            total={result.pagination.total}
            totalPages={result.pagination.totalPages}
            count={result.data.length}
            onPageChange={setPage}
            onPageSizeChange={(limit) => {
              setPage(1);
              setLimit(limit);
            }}
          />
        )}
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">
        Physical quantity includes supplies assigned to active tasks. Available
        quantity excludes supplies those tasks must account for. Use Movements
        to issue, return, or move supplies.
      </p>
      {action && (
        <InventoryMovementDialog
          {...action}
          initialLocationId={action.locationId}
          initialMaterialId={action.materialId}
          materials={materials}
          onClose={() => setAction(null)}
          onConflict={async () => {
            setOptionsVersion((version) => version + 1);
            await load();
          }}
          onSaved={async (label) => {
            setAction(null);
            setNotice(`${label} recorded successfully.`);
            setOptionsVersion((version) => version + 1);
            await load();
          }}
        />
      )}
    </div>
  );
}
