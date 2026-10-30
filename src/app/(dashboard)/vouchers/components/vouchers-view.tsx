"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { ApiRequestError } from "@/lib/api";
import { listPackages } from "@/lib/packages/packages-api";
import {
  createVoucher,
  getVoucher,
  listVouchers,
  updateVoucher,
} from "@/lib/vouchers/vouchers-api";
import type {
  Voucher,
  VoucherDefinition,
  VoucherList,
} from "@/lib/vouchers/types";
import {
  ActionButton,
  ActionPill,
  Button,
  Card,
  Dialog,
  Field,
  Input,
  PageHeader,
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

function errorMessage(e: unknown) {
  return e instanceof ApiRequestError
    ? `${e.message}${e.requestId ? ` (Request ${e.requestId})` : ""}`
    : "Vouchers could not be loaded or saved. Try again.";
}
function dateTime(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Manila",
      }).format(new Date(value))
    : "None";
}
const initial: VoucherDefinition = {
  code: "",
  name: "",
  status: "ACTIVE",
  discountType: "PERCENTAGE",
  value: "",
  applicationBasis: "SUBTOTAL",
  chargeScope: "PACKAGE_ONLY",
  packageType: null,
  packageIds: [],
  startsAt: null,
  endsAt: null,
};
export function VouchersView() {
  const { user } = useAuth();
  const canCreate = hasPermission(user, permissions.vouchersCreate);
  const canUpdate = hasPermission(user, permissions.vouchersUpdate);
  const [result, setResult] = useState<VoucherList | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState({ search: "", status: "" });
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{
    kind: "create" | "edit" | "view" | "status";
    voucher?: Voucher;
  } | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    void listVouchers({ ...query, page, limit })
      .then((v) => {
        if (alive) setResult(v);
      })
      .catch((e) => {
        if (alive) setError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query, page, limit, refresh]);
  useEffect(() => {
    const refresh = () => setRefresh((v) => v + 1);
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  async function open(v: Voucher, kind: "edit" | "view" | "status") {
    if (reading) return;
    setReading(v.id);
    setError(null);
    try {
      setDialog({ kind, voucher: await getVoucher(v.id) });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setReading(null);
    }
  }
  return (
    <>
      <PageHeader
        title="Vouchers"
        description="Single-use booking discounts and server redemption state."
      >
        {canCreate && (
          <Button onClick={() => setDialog({ kind: "create" })}>
            Add voucher
          </Button>
        )}
      </PageHeader>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mb-4 text-sm text-success">
          {success}
        </p>
      )}
      <Card>
        <form
          className="mb-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQuery({ search: search.trim(), status });
          }}
        >
          <Field label="Search">
            <Input
              value={search}
              maxLength={150}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>
          <Field label="Availability">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </Field>
          <Button type="submit">Search</Button>
          <Button
            variant="secondary"
            onClick={() => setRefresh((v) => v + 1)}
            disabled={loading}
          >
            Refresh
          </Button>
        </form>
        <Table label="Vouchers">
          <TableHeader>
            <TableRow>
              <TableHead>Code / name</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Availability</TableHead>
              <TableHead>Redemption</TableHead>
              <TableHead>Redeemed at</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6}>Loading vouchers...</TableCell>
              </TableRow>
            ) : error ? (
              <TableRow>
                <TableCell colSpan={6}>
                  Voucher list unavailable. Refresh to retry.
                </TableCell>
              </TableRow>
            ) : !result?.data.length ? (
              <TableRow>
                <TableCell colSpan={6}>
                  No vouchers match these filters.
                </TableCell>
              </TableRow>
            ) : (
              result.data.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>
                    <p className="font-semibold">{v.code}</p>
                    <p>{v.name}</p>
                  </TableCell>
                  <TableCell>
                    {v.value}
                    {v.discountType === "PERCENTAGE" ? "%" : " PHP"}
                    <p className="text-xs">{v.applicationBasis}</p>
                  </TableCell>
                  <TableCell>{v.status}</TableCell>
                  <TableCell>{v.redemptionStatus}</TableCell>
                  <TableCell>{dateTime(v.redeemedAt)}</TableCell>
                  <TableCell>
                    <ActionPill>
                      <ActionButton
                        action="view"
                        disabled={!!reading}
                        loading={reading === v.id}
                        onClick={() => void open(v, "view")}
                      />
                      {canUpdate && (
                        <>
                          <ActionButton
                            action="edit"
                            disabled={!!reading}
                            onClick={() => void open(v, "edit")}
                          />
                          <ActionButton
                            action={
                              v.status === "ACTIVE" ? "deactivate" : "activate"
                            }
                            disabled={!!reading}
                            onClick={() => void open(v, "status")}
                          />
                        </>
                      )}
                    </ActionPill>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          page={page}
          pageSize={limit}
          count={loading ? 0 : (result?.data.length ?? 0)}
          total={result?.pagination.total ?? 0}
          totalPages={result?.pagination.totalPages ?? 0}
          disabled={loading}
          onPageChange={setPage}
          onPageSizeChange={(v) => {
            setPage(1);
            setLimit(v);
          }}
        />
      </Card>
      {dialog && (
        <VoucherDialog
          key={`${dialog.kind}-${dialog.voucher?.id ?? "new"}`}
          {...dialog}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setSuccess("Voucher saved. Saved booking evidence is unchanged.");
            setRefresh((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
function VoucherDialog({
  kind,
  voucher,
  onClose,
  onSaved,
}: {
  kind: "create" | "edit" | "view" | "status";
  voucher?: Voucher;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState<VoucherDefinition>(voucher ?? initial);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [packages, setPackages] = useState<
    Array<{ id: string; name: string; type: string }>
  >([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [packageSearch, setPackageSearch] = useState("");
  const canReadPackages = hasPermission(user, permissions.packagesRead);
  const editable = kind === "create" || kind === "edit";
  const permitted = hasPermission(
    user,
    kind === "create" ? permissions.vouchersCreate : permissions.vouchersUpdate,
  );
  useEffect(() => {
    if (!editable || !canReadPackages) return;
    let alive = true;
    setCatalogLoading(true);
    setCatalogError(null);
    void (async () => {
      const first = await listPackages({ limit: 100 });
      const all = [...first.data];
      for (let page = 2; page <= first.pagination.totalPages; page++)
        all.push(...(await listPackages({ page, limit: 100 })).data);
      if (alive) setPackages(all);
    })()
      .catch((e) => {
        if (alive) setCatalogError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setCatalogLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [editable, canReadPackages, retry]);
  const set = useCallback(
    <K extends keyof VoucherDefinition>(key: K, value: VoucherDefinition[K]) =>
      setForm((f) => ({ ...f, [key]: value })),
    [],
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current || !permitted) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      if (kind === "status" && voucher)
        await updateVoucher(voucher.id, {
          status: voucher.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
          reason,
        });
      else if (kind === "create") await createVoucher({ ...form, reason });
      else if (voucher) {
        const { code: _code, ...fields } = form;
        await updateVoucher(voucher.id, { ...fields, reason });
      }
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={
        kind === "create"
          ? "Add voucher"
          : kind === "edit"
            ? "Edit voucher"
            : kind === "status"
              ? `${voucher?.status === "ACTIVE" ? "Deactivate" : "Reactivate"} voucher`
              : "Voucher details"
      }
      size="2xl"
      onClose={() => {
        if (!lock.current) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {voucher && (
          <p className="text-sm">
            {voucher.code} / {voucher.status} / {voucher.redemptionStatus}
            <br />
            Redeemed: {dateTime(voucher.redeemedAt)}
          </p>
        )}
        {kind === "status" && (
          <p className="text-sm">
            Changing availability does not restore a consumed code. Completed
            reservation cancellation or refund does not restore its single use.
          </p>
        )}
        {editable && (
          <fieldset disabled={busy} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Code" required>
                <Input
                  required
                  pattern={"[A-Z0-9][A-Z0-9_\\-]{2,63}"}
                  maxLength={64}
                  value={form.code}
                  disabled={kind !== "create"}
                  onChange={(e) => set("code", e.target.value.toUpperCase())}
                />
              </Field>
              <Field label="Name" required>
                <Input
                  required
                  maxLength={150}
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                />
              </Field>
              <Field label="Discount type">
                <Select
                  value={form.discountType}
                  onChange={(e) =>
                    set(
                      "discountType",
                      e.target.value as VoucherDefinition["discountType"],
                    )
                  }
                >
                  <option value="PERCENTAGE">Percentage</option>
                  <option value="AMOUNT">Fixed amount</option>
                </Select>
              </Field>
              <Field label="Value" required>
                <Input
                  required
                  inputMode="decimal"
                  pattern="[0-9]{1,10}(\.[0-9]{1,2})?"
                  value={form.value}
                  onChange={(e) => set("value", e.target.value)}
                />
              </Field>
              <Field label="Application basis">
                <Select
                  value={form.applicationBasis}
                  onChange={(e) => {
                    set(
                      "applicationBasis",
                      e.target.value as VoucherDefinition["applicationBasis"],
                    );
                    if (e.target.value === "PER_NIGHT")
                      set("packageType", "OVERNIGHT");
                  }}
                >
                  <option value="SUBTOTAL">Subtotal</option>
                  <option value="PER_NIGHT">Per charged night</option>
                </Select>
              </Field>
              <Field label="Charge scope">
                <Select
                  value={form.chargeScope}
                  onChange={(e) =>
                    set(
                      "chargeScope",
                      e.target.value as VoucherDefinition["chargeScope"],
                    )
                  }
                >
                  <option value="PACKAGE_ONLY">Package and entrance</option>
                  <option value="PACKAGE_AND_EXTRAS">
                    Package, entrance and eligible extras
                  </option>
                </Select>
              </Field>
              <Field label="Package type">
                <Select
                  value={form.packageType ?? ""}
                  disabled={form.applicationBasis === "PER_NIGHT"}
                  onChange={(e) =>
                    set(
                      "packageType",
                      (e.target.value as VoucherDefinition["packageType"]) ||
                        null,
                    )
                  }
                >
                  <option value="">All types</option>
                  <option value="DAY_TOUR">Day tour</option>
                  <option value="OVERNIGHT">Overnight</option>
                </Select>
              </Field>
              <Field label="Availability">
                <Select
                  value={form.status}
                  onChange={(e) =>
                    set("status", e.target.value as VoucherDefinition["status"])
                  }
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </Select>
              </Field>
              {(["startsAt", "endsAt"] as const).map((key) => (
                <Field
                  key={key}
                  label={
                    key === "startsAt"
                      ? "Starts at (ISO timestamp, optional)"
                      : "Ends at (ISO timestamp, optional)"
                  }
                >
                  <Input
                    value={form[key] ?? ""}
                    placeholder="2026-11-01T00:00:00+08:00"
                    onChange={(e) => set(key, e.target.value || null)}
                  />
                </Field>
              ))}
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">
                Selected package IDs (optional)
              </legend>
              <p className="text-xs text-muted-foreground">
                No selected IDs means all packages matching the type. Selecting
                IDs and a type uses their intersection. Basic Day Tour is
                targeted by its ID.
              </p>
              {!canReadPackages ? (
                <p className="text-sm">
                  Package browsing requires packages:read. Existing targets are
                  preserved.
                </p>
              ) : catalogError ? (
                <>
                  <p role="alert">{catalogError}</p>
                  <Button
                    variant="secondary"
                    onClick={() => setRetry((v) => v + 1)}
                  >
                    Retry packages
                  </Button>
                </>
              ) : catalogLoading ? (
                <p>Loading packages...</p>
              ) : (
                <>
                  <Input
                    aria-label="Search target packages"
                    value={packageSearch}
                    onChange={(e) => setPackageSearch(e.target.value)}
                  />
                  <div className="max-h-48 space-y-2 overflow-y-auto">
                    {packages
                      .filter(
                        (p) =>
                          p.name
                            .toLowerCase()
                            .includes(packageSearch.toLowerCase()) ||
                          p.id.includes(packageSearch),
                      )
                      .map((p) => (
                        <label
                          key={p.id}
                          className="flex items-start gap-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={form.packageIds.includes(p.id)}
                            onChange={(e) =>
                              set(
                                "packageIds",
                                e.target.checked
                                  ? [...form.packageIds, p.id]
                                  : form.packageIds.filter((id) => id !== p.id),
                              )
                            }
                          />
                          <span>
                            {p.name} / {p.type}
                            <span className="block text-xs text-muted-foreground">
                              {p.id}
                            </span>
                          </span>
                        </label>
                      ))}
                  </div>
                </>
              )}
              {form.packageIds.map((id) => (
                <p key={id} className="break-all text-xs">
                  Selected: {id}{" "}
                  <button
                    type="button"
                    className="text-primary"
                    onClick={() =>
                      set(
                        "packageIds",
                        form.packageIds.filter((v) => v !== id),
                      )
                    }
                  >
                    Remove
                  </button>
                </p>
              ))}
            </fieldset>
          </fieldset>
        )}
        {kind === "view" && voucher && (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {Object.entries({
              Name: voucher.name,
              Discount: `${voucher.discountType} ${voucher.value}`,
              Basis: voucher.applicationBasis,
              Scope: voucher.chargeScope,
              "Package type": voucher.packageType ?? "All types",
              "Package IDs":
                voucher.packageIds.join(", ") || "All matching packages",
              Starts: dateTime(voucher.startsAt),
              Ends: dateTime(voucher.endsAt),
              Created: dateTime(voucher.createdAt),
              Updated: dateTime(voucher.updatedAt),
            }).map(([key, value]) => (
              <div key={key}>
                <dt className="font-semibold">{key}</dt>
                <dd className="break-all">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {kind !== "view" && (
          <Field label="Reason" required>
            <Input
              required
              maxLength={1000}
              disabled={busy}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        )}
        <div className="flex justify-end gap-2 border-t border-border-soft pt-4">
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Close
          </Button>
          {kind !== "view" && permitted && (
            <Button type="submit" loading={busy}>
              Save voucher
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
