"use client";
import {
  useCallback,
  useEffect,
  useId,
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
  StatusBadge,
  statusTone,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TablePagination,
  DEFAULT_PAGE_SIZE,
} from "@/components/ui";

const voucherStatusLabels = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  AVAILABLE: "Available",
  HELD: "Held",
  CONSUMED: "Consumed",
} as const;

function VoucherStatusPill({
  status,
}: {
  status: Voucher["status"] | Voucher["redemptionStatus"];
}) {
  return (
    <StatusBadge tone={status === "HELD" ? "warning" : statusTone(status)}>
      {voucherStatusLabels[status]}
    </StatusBadge>
  );
}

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
function usageLabel(
  voucher: Pick<Voucher, "maxRedemptions" | "redemptionsUsed">,
) {
  return voucher.maxRedemptions === null
    ? `${voucher.redemptionsUsed} used · Unlimited`
    : `${voucher.redemptionsUsed} / ${voucher.maxRedemptions} used`;
}
function dateInputValue(value: string | null) {
  if (!value) return "";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? new Date(timestamp + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
    : "";
}
function validityTimestamp(date: string, endOfDay: boolean) {
  return date ? `${date}T${endOfDay ? "23:59:59" : "00:00:00"}+08:00` : null;
}
const initial: VoucherDefinition = {
  code: "",
  name: "",
  status: "ACTIVE",
  discountType: "PERCENTAGE",
  value: "",
  maxRedemptions: 1,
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
    <div className="w-full min-w-0">
      <PageHeader
        title="Vouchers"
        description="Reusable booking discounts with server-managed redemption limits."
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
      <Card className="mb-4 w-full">
        <form
          className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_auto] [&_label]:font-normal"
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
              placeholder="Search code or name"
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
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-1">
            <Button type="submit">Search</Button>
            <Button
              variant="secondary"
              onClick={() => setRefresh((v) => v + 1)}
              disabled={loading}
            >
              Refresh
            </Button>
          </div>
        </form>
      </Card>
      <Card className="w-full min-w-0">
        <Table
          label="Vouchers"
          columns={[
            { width: 240 },
            { width: 180 },
            { width: 130 },
            { width: 140 },
            { width: 180 },
            { width: 132, fixed: true },
          ]}
        >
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
                  <TableCell>
                    <VoucherStatusPill status={v.status} />
                  </TableCell>
                  <TableCell>
                    <VoucherStatusPill status={v.redemptionStatus} />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {usageLabel(v)}
                    </p>
                  </TableCell>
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
    </div>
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
  const formId = useId();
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
    if (kind === "status" || !canReadPackages) return;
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
  }, [kind, canReadPackages, retry]);
  const set = useCallback(
    <K extends keyof VoucherDefinition>(key: K, value: VoucherDefinition[K]) =>
      setForm((f) => ({ ...f, [key]: value })),
    [],
  );
  const startDate = dateInputValue(form.startsAt);
  const endDate = dateInputValue(form.endsAt);
  const validityError =
    startDate && endDate && endDate < startDate
      ? "The to date must be the same as or after the from date."
      : undefined;
  function setValidityDate(key: "startsAt" | "endsAt", value: string) {
    if (key === "endsAt" && value && startDate && value < startDate) return;
    setError(null);
    setForm((current) => {
      if (key === "startsAt") {
        const currentEndDate = dateInputValue(current.endsAt);
        return {
          ...current,
          startsAt: validityTimestamp(value, false),
          endsAt:
            value && currentEndDate && currentEndDate < value
              ? validityTimestamp(value, true)
              : current.endsAt,
        };
      }
      return { ...current, endsAt: validityTimestamp(value, true) };
    });
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (validityError) {
      setError(validityError);
      return;
    }
    if (lock.current || !permitted) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const payload: VoucherDefinition = {
      ...form,
      startsAt: validityTimestamp(startDate, false),
      endsAt: validityTimestamp(endDate, true),
    };
    try {
      if (kind === "status" && voucher)
        await updateVoucher(voucher.id, {
          status: voucher.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
          reason,
        });
      else if (kind === "create") await createVoucher({ ...payload });
      else if (voucher) {
        const { code: _code, ...fields } = payload;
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
      size={editable || kind === "view" ? "xl" : "default"}
      description={
        voucher ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold">
              {voucher.code}
            </span>
            <VoucherStatusPill status={voucher.status} />
            <VoucherStatusPill status={voucher.redemptionStatus} />
          </div>
        ) : (
          "Define a discount, usage limit, and the bookings it applies to."
        )
      }
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2">
            <Button variant="secondary" disabled={busy} onClick={onClose}>
              {kind === "view" ? "Close" : "Cancel"}
            </Button>
            {kind !== "view" && permitted && (
              <Button form={formId} type="submit" loading={busy}>
                Save voucher
              </Button>
            )}
          </div>
        </div>
      }
      onClose={() => {
        if (!lock.current) onClose();
      }}
    >
      <form id={formId} onSubmit={submit} className="space-y-6">
        {kind === "status" && (
          <p className="text-sm">
            Changing availability does not restore consumed uses. Completed
            reservation cancellation or refund does not restore a redeemed use.
          </p>
        )}
        {editable && (
          <fieldset
            disabled={busy}
            className="grid items-start gap-6 lg:grid-cols-2"
          >
            <div className="min-w-0 space-y-6">
              <section className="space-y-4" aria-label="Voucher details">
                <h3 className="text-sm font-semibold">Voucher details</h3>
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
                <Field label="Availability">
                  <Select
                    value={form.status}
                    onChange={(e) =>
                      set(
                        "status",
                        e.target.value as VoucherDefinition["status"],
                      )
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </Select>
                </Field>
                <Field label="Usage limit" required>
                  <Select
                    value={
                      form.maxRedemptions === null ? "UNLIMITED" : "LIMITED"
                    }
                    onChange={(e) =>
                      set(
                        "maxRedemptions",
                        e.target.value === "UNLIMITED"
                          ? null
                          : (form.maxRedemptions ?? 1),
                      )
                    }
                  >
                    <option value="LIMITED">Limited uses</option>
                    <option value="UNLIMITED">Unlimited uses</option>
                  </Select>
                </Field>
                {form.maxRedemptions !== null && (
                  <Field label="Maximum uses" required>
                    <Input
                      required
                      type="number"
                      min={1}
                      max={2147483647}
                      step={1}
                      value={form.maxRedemptions}
                      onChange={(e) => {
                        const value = Math.floor(Number(e.target.value));
                        set("maxRedemptions", value > 0 ? value : 1);
                      }}
                    />
                  </Field>
                )}
                <p className="text-xs text-muted-foreground">
                  Active checkout holds temporarily reserve a use. Released
                  holds become available again.
                </p>
              </section>
              <section
                className="space-y-4 border-t border-border-soft pt-5"
                aria-label="Discount"
              >
                <h3 className="text-sm font-semibold">Discount</h3>
                <div className="grid gap-4 sm:grid-cols-2">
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
                </div>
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
              </section>
            </div>
            <div className="min-w-0 space-y-6">
              <section className="space-y-4" aria-label="Eligible packages">
                <h3 className="text-sm font-semibold">Eligible packages</h3>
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
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold">
                    Specific packages (optional)
                  </legend>
                  <p className="text-xs text-muted-foreground">
                    Leave unselected to allow every package of the chosen type.
                    When packages are selected, both the package and type must
                    match.
                  </p>
                  {!canReadPackages ? (
                    <p className="text-sm">
                      Package browsing is unavailable for your account. Existing
                      selections are preserved.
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
                        placeholder="Search packages"
                        value={packageSearch}
                        onChange={(e) => setPackageSearch(e.target.value)}
                      />
                      <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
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
                              className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-background"
                            >
                              <input
                                type="checkbox"
                                checked={form.packageIds.includes(p.id)}
                                onChange={(e) =>
                                  set(
                                    "packageIds",
                                    e.target.checked
                                      ? [...form.packageIds, p.id]
                                      : form.packageIds.filter(
                                          (id) => id !== p.id,
                                        ),
                                  )
                                }
                              />
                              <span>
                                {p.name}
                                <span className="block text-xs text-muted-foreground">
                                  {p.type === "DAY_TOUR"
                                    ? "Day tour"
                                    : "Overnight"}
                                </span>
                              </span>
                            </label>
                          ))}
                      </div>
                    </>
                  )}
                  {form.packageIds.map((id) => (
                    <p key={id} className="break-all text-xs">
                      {packages.find((item) => item.id === id)?.name ?? id}{" "}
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
              </section>
              <section
                className="space-y-4 border-t border-border-soft pt-5"
                aria-label="Validity period"
              >
                <h3 className="text-sm font-semibold">Validity period</h3>
                <p className="text-xs text-muted-foreground">
                  Choose the dates when this voucher can be used. Leave either
                  date empty for no limit. It starts at 12:00 AM on the first
                  date and ends at 11:59 PM on the last date (Asia/Manila).
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="From date (optional)">
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) =>
                        setValidityDate("startsAt", e.target.value)
                      }
                    />
                  </Field>
                  <Field label="To date (optional)" error={validityError}>
                    <Input
                      type="date"
                      min={startDate || undefined}
                      value={endDate}
                      aria-invalid={validityError ? true : undefined}
                      onChange={(e) =>
                        setValidityDate("endsAt", e.target.value)
                      }
                    />
                  </Field>
                </div>
              </section>
            </div>
          </fieldset>
        )}
        {kind === "view" && voucher && (
          <div className="space-y-6">
            <div className="rounded-xl bg-background p-4">
              <p className="break-words text-sm font-medium">{voucher.name}</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {voucher.discountType === "PERCENTAGE"
                  ? `${voucher.value}% off`
                  : `₱${voucher.value} off`}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {voucher.applicationBasis === "PER_NIGHT"
                  ? "Per charged night"
                  : "Applied to the subtotal"}
              </p>
            </div>
            <div className="grid items-start gap-6 sm:grid-cols-2">
              <section className="space-y-4" aria-label="Discount details">
                <h3 className="text-sm font-semibold">Discount details</h3>
                <dl className="space-y-4">
                  <VoucherDetail
                    label="Type"
                    value={
                      voucher.discountType === "PERCENTAGE"
                        ? "Percentage"
                        : "Fixed amount"
                    }
                  />
                  <VoucherDetail
                    label="Applies to"
                    value={
                      voucher.chargeScope === "PACKAGE_ONLY"
                        ? "Package and entrance"
                        : "Package, entrance and eligible extras"
                    }
                  />
                </dl>
              </section>
              <section className="space-y-4" aria-label="Eligible packages">
                <h3 className="text-sm font-semibold">Eligible packages</h3>
                <dl className="space-y-4">
                  <VoucherDetail
                    label="Package type"
                    value={
                      voucher.packageType === "DAY_TOUR"
                        ? "Day tour"
                        : voucher.packageType === "OVERNIGHT"
                          ? "Overnight"
                          : "All types"
                    }
                  />
                  <VoucherDetail
                    label="Packages"
                    value={
                      voucher.packageIds.length
                        ? voucher.packageIds
                            .map(
                              (id) =>
                                packages.find((item) => item.id === id)?.name ??
                                id,
                            )
                            .join(", ")
                        : "All packages matching the type"
                    }
                  />
                </dl>
                {catalogLoading && (
                  <p role="status" className="text-xs text-muted-foreground">
                    Loading package names…
                  </p>
                )}
                {catalogError && (
                  <p role="status" className="text-xs text-muted-foreground">
                    Package names unavailable. Saved package references are
                    shown.
                  </p>
                )}
              </section>
            </div>
            <section
              className="space-y-4 border-t border-border-soft pt-5"
              aria-label="Validity"
            >
              <h3 className="text-sm font-semibold">Validity</h3>
              <dl className="grid gap-4 sm:grid-cols-2">
                <VoucherDetail
                  label="Starts"
                  value={
                    voucher.startsAt
                      ? dateTime(voucher.startsAt)
                      : "No start date"
                  }
                />
                <VoucherDetail
                  label="Ends"
                  value={
                    voucher.endsAt ? dateTime(voucher.endsAt) : "No end date"
                  }
                />
              </dl>
            </section>
            <section
              className="space-y-4 border-t border-border-soft pt-5"
              aria-label="Redemption and history"
            >
              <h3 className="text-sm font-semibold">Redemption and history</h3>
              <dl className="grid gap-4 sm:grid-cols-3">
                <VoucherDetail
                  label="Usage limit"
                  value={usageLabel(voucher)}
                />
                <VoucherDetail
                  label="Redeemed"
                  value={
                    voucher.redeemedAt
                      ? dateTime(voucher.redeemedAt)
                      : "Not redeemed"
                  }
                />
                <VoucherDetail
                  label="Created"
                  value={dateTime(voucher.createdAt)}
                />
                <VoucherDetail
                  label="Updated"
                  value={dateTime(voucher.updatedAt)}
                />
              </dl>
            </section>
          </div>
        )}
        {kind !== "view" && kind !== "create" && (
          <section className="space-y-3 border-t border-border-soft pt-5">
            <Field label="Reason (optional)">
              <Input
                maxLength={1000}
                disabled={busy}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optionally explain this change"
              />
            </Field>
          </section>
        )}
      </form>
    </Dialog>
  );
}

function VoucherDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm leading-6 text-foreground">
        {value}
      </dd>
    </div>
  );
}
