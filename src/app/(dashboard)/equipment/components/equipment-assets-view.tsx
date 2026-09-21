"use client";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  createEquipmentAsset,
  getEquipmentAsset,
  listEquipmentAssets,
  listEquipmentTypes,
  updateEquipmentAsset,
} from "@/lib/equipment/equipment-api";
import type {
  EquipmentAsset,
  EquipmentAssetCondition,
  EquipmentAssetStatus,
  EquipmentType,
} from "@/lib/equipment/types";
import { EquipmentSectionNav } from "./equipment-section-nav";

type DialogState =
  { type: "create" } | { type: "details" | "edit"; asset: EquipmentAsset };
const selectClass =
  "w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
const conditions: EquipmentAssetCondition[] = [
  "NEW",
  "GOOD",
  "FAIR",
  "POOR",
  "DAMAGED",
];
const statuses: EquipmentAssetStatus[] = [
  "AVAILABLE",
  "MAINTENANCE",
  "RETIRED",
];
function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed.";
  if (error.status === 409)
    return "An equipment asset with this code already exists.";
  return error.message;
}

export function EquipmentAssetsView() {
  const { user } = useAuth();
  const canCreate = hasPermission(user, permissions.equipmentCreate);
  const canUpdate = hasPermission(user, permissions.equipmentUpdate);
  const [assets, setAssets] = useState<EquipmentAsset[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [typeId, setTypeId] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const assetGroups = Array.from(
    assets
      .reduce<
        Map<
          string,
          {
            category: Pick<EquipmentType, "id" | "name">;
            assets: EquipmentAsset[];
          }
        >
      >((groups, asset) => {
        const equipmentType = types.find(
          (type) => type.id === asset.equipmentType.id,
        );
        const profile = equipmentType ?? {
          id: asset.equipmentType.id,
          name: asset.equipmentType.name,
        };
        const existing = groups.get(profile.id);
        if (existing) existing.assets.push(asset);
        else groups.set(profile.id, { category: profile, assets: [asset] });
        return groups;
      }, new Map())
      .values(),
  );
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listEquipmentAssets({
        search: search || undefined,
        equipmentTypeId: typeId || undefined,
        page,
        limit: 20,
      });
      setAssets(result.data);
      setTotalPages(result.pagination.totalPages);
    } catch (x) {
      setError(message(x));
    } finally {
      setLoading(false);
    }
  }, [page, search, typeId]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    void listEquipmentTypes({ trackingMode: "INDIVIDUAL", limit: 100 })
      .then((x) => setTypes(x.data))
      .catch((x) => setError(message(x)));
  }, []);
  async function details(asset: EquipmentAsset) {
    try {
      setDialog({ type: "details", asset: await getEquipmentAsset(asset.id) });
    } catch (x) {
      setError(message(x));
    }
  }
  function done(text: string) {
    setDialog(null);
    setNotice(text);
    void load();
  }
  return (
    <div>
      <PageHeader
        title="Equipment catalog"
        description="Only individually tracked profiles appear here. Quantity-tracked stock is managed from Equipment Profiles."
      >
        {canCreate && (
          <Button
            disabled={!types.length}
            onClick={() => setDialog({ type: "create" })}
          >
            Add individual asset
          </Button>
        )}
      </PageHeader>
      <EquipmentSectionNav active="assets" />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      <Card className="mb-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="grid gap-3 md:grid-cols-[1fr_220px_auto]"
        >
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search asset code"
            maxLength={50}
          />
          <select
            value={typeId}
            onChange={(e) => {
              setPage(1);
              setTypeId(e.target.value);
            }}
            className={selectClass}
          >
            <option value="">All individual profiles</option>
            {types.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </Card>
      <Card>
        {error ? (
          <div className="py-20 text-center text-sm text-destructive">
            {error}
          </div>
        ) : loading ? (
          <p className="py-20 text-center text-sm text-muted-foreground">
            Loading individual assets…
          </p>
        ) : !assets.length ? (
          <EmptyState
            title="No individual assets found"
            description="Create an asset under an individually tracked equipment profile."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-180 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Code</th>
                    <th className="px-3 py-3 font-semibold">Profile</th>
                    <th className="px-3 py-3 font-semibold">Condition</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="w-72 px-3 py-3 text-right font-semibold whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                {assetGroups.map(
                  ({ category: profile, assets: groupAssets }) => (
                    <tbody key={profile.id}>
                      <tr className="border-b border-border bg-background/70">
                        <th
                          scope="rowgroup"
                          colSpan={5}
                          className="px-3 py-2.5 text-sm font-semibold text-foreground"
                        >
                          {profile.name}
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {groupAssets.length} on this page
                          </span>
                        </th>
                      </tr>
                      {groupAssets.map((asset) => (
                        <tr
                          key={asset.id}
                          className="border-b border-border-soft last:border-0"
                        >
                          <td className="px-3 py-4 font-semibold">
                            {asset.code}
                          </td>
                          <td className="px-3 py-4">
                            {asset.equipmentType.name}
                          </td>
                          <td className="px-3 py-4">{asset.condition}</td>
                          <td className="px-3 py-4">
                            <StatusBadge tone={statusTone(asset.status)}>
                              {asset.status}
                            </StatusBadge>
                          </td>
                          <td className="w-72 px-3 py-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => void details(asset)}
                              >
                                Details
                              </Button>
                              {canUpdate && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    setDialog({ type: "edit", asset })
                                  }
                                >
                                  Edit
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  ),
                )}
              </table>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((v) => v - 1)}
              >
                Previous
              </Button>
              <span className="py-2 text-sm">
                Page {page} of {Math.max(totalPages, 1)}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((v) => v + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </Card>
      {dialog?.type === "create" && (
        <AssetForm
          types={types}
          onClose={() => setDialog(null)}
          onSaved={() => done("Individual asset created.")}
        />
      )}
      {dialog?.type === "edit" && (
        <AssetForm
          asset={dialog.asset}
          types={types}
          onClose={() => setDialog(null)}
          onSaved={() => done("Individual asset updated.")}
        />
      )}
      {dialog?.type === "details" && (
        <AssetDetails asset={dialog.asset} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

function AssetForm({
  asset,
  types,
  onClose,
  onSaved,
}: {
  asset?: EquipmentAsset;
  types: EquipmentType[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const input = {
      equipmentTypeId: String(d.get("equipmentTypeId")),
      code: String(d.get("code") || "").trim(),
      condition: String(d.get("condition")) as EquipmentAssetCondition,
      status: String(d.get("status")) as EquipmentAssetStatus,
      notes: String(d.get("notes") || "").trim() || null,
    };
    setSaving(true);
    setError(null);
    try {
      if (asset) await updateEquipmentAsset(asset.id, input);
      else await createEquipmentAsset(input);
      onSaved();
    } catch (x) {
      setError(message(x));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog
      title={asset ? "Edit individual asset" : "Add individual asset"}
      onClose={onClose}
    >
      <form className="space-y-4" onSubmit={submit}>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Field label="Individual equipment profile" required>
          <select
            name="equipmentTypeId"
            defaultValue={asset?.equipmentType.id ?? ""}
            required
            className={selectClass}
          >
            <option value="" disabled>
              Select profile
            </option>
            {types.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({x.status.toLowerCase()})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Asset code" required>
          <Input
            name="code"
            defaultValue={asset?.code}
            maxLength={50}
            required
          />
          <span className="mt-1 block text-xs text-muted-foreground">
            The backend normalizes asset codes to uppercase.
          </span>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Condition" required>
            <select
              name="condition"
              defaultValue={asset?.condition ?? "GOOD"}
              className={selectClass}
            >
              {conditions.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status" required>
            <select
              name="status"
              defaultValue={asset?.status ?? "AVAILABLE"}
              className={selectClass}
            >
              {statuses.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Notes">
          <textarea
            name="notes"
            defaultValue={asset?.notes ?? ""}
            maxLength={1000}
            rows={4}
            className={selectClass}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save asset"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
function AssetDetails({
  asset,
  onClose,
}: {
  asset: EquipmentAsset;
  onClose: () => void;
}) {
  return (
    <Dialog title="Individual asset details" onClose={onClose}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail k="Code" v={asset.code} />
        <Detail k="Profile" v={asset.equipmentType.name} />
        <Detail k="Condition" v={asset.condition} />
        <Detail
          k="Status"
          v={
            <StatusBadge tone={statusTone(asset.status)}>
              {asset.status}
            </StatusBadge>
          }
        />
        <div className="sm:col-span-2">
          <Detail k="Notes" v={asset.notes || "No notes"} />
        </div>
      </dl>
    </Dialog>
  );
}
function Detail({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="mt-1">{v}</dd>
    </div>
  );
}
