"use client";
import {
  ActionPill,
  ActionButton,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
  TablePagination,
  DEFAULT_PAGE_SIZE,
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

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";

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
  EquipmentAssetStatus,
  EquipmentType,
} from "@/lib/equipment/types";
import { EquipmentSectionNav } from "./equipment-section-nav";

type DialogState =
  { type: "create" } | { type: "details" | "edit"; asset: EquipmentAsset };
const selectClass =
  "w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
const statuses: EquipmentAssetStatus[] = [
  "AVAILABLE",
  "MAINTENANCE",
  "RETIRED",
];
function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed.";
  if (
    error.status === 409 &&
    error.detail === "Equipment asset code is already in use"
  )
    return "An equipment asset with this code already exists.";
  return error.message;
}

function hasEquipmentAssetChanges(
  asset: EquipmentAsset,
  input: {
    equipmentTypeId: string;
    code: string;
    status: EquipmentAssetStatus;
    notes: string | null;
  },
): boolean {
  return !(
    input.equipmentTypeId === asset.equipmentType.id &&
    input.code.toUpperCase() === asset.code &&
    input.status === asset.status &&
    input.notes === asset.notes
  );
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
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listEquipmentAssets({
        search: search || undefined,
        equipmentTypeId: typeId || undefined,
        page,
        limit: pageSize,
      });
      setAssets(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (x) {
      setError(message(x));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, typeId]);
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
        title="Rental Equipment"
        description="Manage physical assets for individually tracked rental types. Quantity-tracked stock is managed from Types."
      />
      <EquipmentSectionNav
        active="assets"
        actions={
          canCreate && (
            <Button
              disabled={!types.length}
              onClick={() => setDialog({ type: "create" })}
            >
              Add individual asset
            </Button>
          )
        }
      />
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
            <option value="">All individual types</option>
            {types.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="primary">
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
            description="Create an asset under an individually tracked rental type."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Equipment assets"
                columns={[
                  { width: 190 },
                  { width: 300 },
                  { width: 170 },
                  { width: 104, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sticky className="whitespace-nowrap">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assets.map((asset) => (
                    <TableRow key={asset.id}>
                      <TableCell className="font-semibold">
                        <TruncatedText>{asset.code}</TruncatedText>
                      </TableCell>
                      <TableCell>
                        <TruncatedText>
                          {asset.equipmentType.name}
                        </TruncatedText>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusTone(asset.status)}>
                          {asset.status}
                        </StatusBadge>
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill name={asset.code}>
                          <ActionButton
                            action="details"
                            size="sm"
                            onClick={() => void details(asset)}
                          >
                            Details
                          </ActionButton>
                          {canUpdate && (
                            <ActionButton
                              action="edit"
                              size="sm"
                              onClick={() => setDialog({ type: "edit", asset })}
                            >
                              Edit
                            </ActionButton>
                          )}
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {!loading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
            page={page}
            totalPages={totalPages}
            total={total}
            count={assets.length}
            disabled={loading}
            onPageChange={setPage}
          />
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
      status: String(d.get("status")) as EquipmentAssetStatus,
      notes: String(d.get("notes") || "").trim() || null,
    };
    if (asset && !hasEquipmentAssetChanges(asset, input)) {
      setError("No changes were made.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (asset) {
        await updateEquipmentAsset(asset.id, {
          ...(input.equipmentTypeId !== asset.equipmentType.id
            ? { equipmentTypeId: input.equipmentTypeId }
            : {}),
          ...(input.code.toUpperCase() !== asset.code
            ? { code: input.code }
            : {}),
          ...(input.status !== asset.status ? { status: input.status } : {}),
          ...(input.notes !== asset.notes ? { notes: input.notes } : {}),
        });
      } else {
        await createEquipmentAsset(input);
      }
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
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Field label="Individual rental type" required>
          <select
            name="equipmentTypeId"
            defaultValue={asset?.equipmentType.id ?? ""}
            required
            className={selectClass}
          >
            <option value="" disabled>
              Select type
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
        <Detail k="Type" v={asset.equipmentType.name} />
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
