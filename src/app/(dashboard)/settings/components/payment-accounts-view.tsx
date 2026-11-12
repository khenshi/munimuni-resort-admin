/* Backend image hosts are provider-neutral, so a native image preserves arbitrary HTTPS URLs. */
/* eslint-disable @next/next/no-img-element */
"use client";

import {
  ActionButton,
  ActionPill,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { useAuth } from "@/components/auth/auth-provider";
import { ApiRequestError, getValidationErrorMessage } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  createPaymentAccount,
  listPaymentAccounts,
  removePaymentAccountQr,
  updatePaymentAccount,
  uploadPaymentAccountQr,
} from "@/lib/payment-accounts/payment-accounts-api";
import type {
  CreatePaymentAccountInput,
  ReceivingAccountSnapshot,
  StaffPaymentAccount,
  UpdatePaymentAccountInput,
} from "@/lib/payment-accounts/types";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

const methodLabels: Record<ReceivingAccountSnapshot["method"], string> = {
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
};

function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .filter((issue) => typeof issue.path[0] === "string")
      .map((issue) => [
        String(issue.path[0]),
        getValidationErrorMessage(issue),
      ]),
  );
}

function listError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Payment accounts could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view payment accounts.";
  if (error.status === 429)
    return "Too many requests. Please try again later.";
  if (error.status === 503)
    return "The payment account service is temporarily unavailable.";
  return error.message;
}

function mutationError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The payment account could not be saved. Please try again.";
  if (error.status === 403)
    return "You do not have permission to change payment accounts.";
  if (error.status === 404)
    return "This payment account no longer exists. Refresh the list and try again.";
  if (error.status === 409)
    return `${error.message} Refresh the list and try again.`;
  if (error.status === 429)
    return "Too many requests. Please try again later.";
  if (error.status === 502 || error.status === 503)
    return "The payment account service is temporarily unavailable.";
  return error.message;
}

function qrFileError(file: File): string | null {
  if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type))
    return "Choose a JPEG, PNG, or WebP image.";
  if (file.size === 0) return "Choose a non-empty image.";
  if (file.size > 5 * 1024 * 1024) return "The image must be 5 MB or smaller.";
  return null;
}

export function PaymentAccountsView() {
  const { user } = useAuth();
  const canUpdate = hasPermission(user, permissions.settingsUpdate);
  const [accounts, setAccounts] = useState<StaffPaymentAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<StaffPaymentAccount | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [viewingQr, setViewingQr] = useState<{
    account: StaffPaymentAccount;
    qr: NonNullable<StaffPaymentAccount["qr"]>;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAccounts(await listPaymentAccounts());
    } catch (caught: unknown) {
      setError(listError(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(
    input: CreatePaymentAccountInput | UpdatePaymentAccountInput,
    qrFile: File | null,
  ) {
    const editingId = editing?.id;
    const saved = editingId
      ? await updatePaymentAccount(
          editingId,
          input as UpdatePaymentAccountInput,
        )
      : await createPaymentAccount(input as CreatePaymentAccountInput);
    let qrFailed = false;
    if (qrFile) {
      try {
        await uploadPaymentAccountQr(saved.id, qrFile);
      } catch {
        qrFailed = true;
      }
    }
    setCreating(false);
    setEditing(null);
    setNotice(
      qrFailed
        ? "The account was saved, but the QR image could not be uploaded. Edit the account to retry."
        : editingId
          ? "Payment account updated successfully."
          : "Payment account created successfully.",
    );
    await load();
  }

  async function changeStatus(account: StaffPaymentAccount) {
    setBusy(`${account.id}:status`);
    setError(null);
    try {
      await updatePaymentAccount(account.id, { isActive: !account.isActive });
      setNotice(
        `Payment account ${account.isActive ? "deactivated" : "reactivated"} successfully.`,
      );
      await load();
    } catch (caught: unknown) {
      setError(mutationError(caught));
    } finally {
      setBusy(null);
    }
  }

  async function uploadQr(account: StaffPaymentAccount, file: File) {
    const validation = qrFileError(file);
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(`${account.id}:qr`);
    setError(null);
    try {
      await uploadPaymentAccountQr(account.id, file);
      setNotice("QR image updated successfully.");
      setViewingQr(null);
      await load();
    } catch (caught: unknown) {
      const message = mutationError(caught);
      if (caught instanceof ApiRequestError && caught.status === 409)
        await load();
      setError(message);
    } finally {
      setBusy(null);
    }
  }

  async function removeQr(account: StaffPaymentAccount) {
    if (!window.confirm("Remove this public QR image?")) return;
    setBusy(`${account.id}:remove-qr`);
    setError(null);
    try {
      await removePaymentAccountQr(account.id);
      setNotice("QR image removed successfully.");
      setViewingQr(null);
      await load();
    } catch (caught: unknown) {
      setError(mutationError(caught));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card
      className="mt-4"
      title="Payment accounts"
      action={
        canUpdate && (
          <Button size="sm" onClick={() => setCreating(true)}>
            Add account
          </Button>
        )
      }
    >
      <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
        Manage the bank and e-wallet details shown to guests and used by staff
        when approving payment proofs. Account numbers remain text so leading
        zeroes are preserved.
      </p>
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {error && !viewingQr && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive">
          <span role="alert">{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {loading ? (
        <p
          role="status"
          className="py-12 text-center text-sm text-muted-foreground"
        >
          Loading payment accounts…
        </p>
      ) : error ? null : accounts.length === 0 ? (
        <EmptyState
          title="No payment accounts"
          description="Add a bank or e-wallet account to publish payment instructions and approve online proofs."
        />
      ) : (
        <Table
          label="Payment accounts"
          minWidth={920}
          columns={[
            { width: 180 },
            { width: 140 },
            { width: 180 },
            { width: 150 },
            { width: 110 },
            { width: 120 },
            { width: canUpdate ? 260 : 80, fixed: true },
          ]}
        >
          <TableHeader>
            <TableRow>
              <TableHead>Institution</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Account name</TableHead>
              <TableHead>Account number</TableHead>
              <TableHead numeric>Position</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sticky>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((account) => {
              return (
                <TableRow key={account.id}>
                  <TableCell className="font-semibold">
                    {account.institution}
                  </TableCell>
                  <TableCell>{methodLabels[account.method]}</TableCell>
                  <TableCell>{account.accountName}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium tabular-nums">
                    {account.accountNumber}
                  </TableCell>
                  <TableCell numeric>{account.position}</TableCell>
                  <TableCell>
                    <StatusBadge
                      tone={account.isActive ? "success" : "neutral"}
                    >
                      {account.isActive ? "Active" : "Inactive"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell sticky>
                    {canUpdate && (
                      <PaymentAccountActions
                        account={account}
                        busy={busy}
                        onEdit={() => setEditing(account)}
                        onChangeStatus={() => void changeStatus(account)}
                        onUpload={(file) => void uploadQr(account, file)}
                        onViewQr={() => {
                          if (account.qr) {
                            setError(null);
                            setViewingQr({ account, qr: account.qr });
                          }
                        }}
                      />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {(creating || editing) && (
        <PaymentAccountFormDialog
          account={editing ?? undefined}
          onClose={() => {
            if (!busy) {
              setCreating(false);
              setEditing(null);
            }
          }}
          onSubmit={save}
        />
      )}
      {viewingQr && (
        <PaymentAccountQrDialog
          account={viewingQr.account}
          qr={viewingQr.qr}
          busy={busy}
          error={error}
          onClose={() => {
            if (!busy) setViewingQr(null);
          }}
          onUpload={(file) => void uploadQr(viewingQr.account, file)}
          onRemove={() => void removeQr(viewingQr.account)}
        />
      )}
    </Card>
  );
}

function PaymentAccountActions({
  account,
  busy,
  onEdit,
  onChangeStatus,
  onUpload,
  onViewQr,
}: {
  account: StaffPaymentAccount;
  busy: string | null;
  onEdit: () => void;
  onChangeStatus: () => void;
  onUpload: (file: File) => void;
  onViewQr: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const accountBusy = busy?.startsWith(`${account.id}:`);
  return (
    <>
      <ActionPill name={account.institution}>
        <ActionButton
          action="edit"
          size="sm"
          disabled={Boolean(accountBusy)}
          onClick={onEdit}
        >
          Edit
        </ActionButton>
        <ActionButton
          action={account.isActive ? "deactivate" : "activate"}
          size="sm"
          loading={busy === `${account.id}:status`}
          onClick={onChangeStatus}
        >
          {account.isActive ? "Deactivate" : "Activate"}
        </ActionButton>
        {account.qr ? (
          <ActionButton
            action="view"
            size="sm"
            disabled={Boolean(accountBusy)}
            onClick={onViewQr}
          >
            View QR
          </ActionButton>
        ) : (
          <ActionButton
            action="upload"
            size="sm"
            disabled={Boolean(accountBusy)}
            onClick={() => inputRef.current?.click()}
          >
            Add QR
          </ActionButton>
        )}
      </ActionPill>
      {!account.qr && (
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={Boolean(accountBusy)}
          aria-label={`Add QR for ${account.institution}`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.currentTarget.value = "";
            if (file) onUpload(file);
          }}
        />
      )}
    </>
  );
}

function PaymentAccountQrDialog({
  account,
  qr,
  busy,
  error,
  onClose,
  onUpload,
  onRemove,
}: {
  account: StaffPaymentAccount;
  qr: NonNullable<StaffPaymentAccount["qr"]>;
  busy: string | null;
  error: string | null;
  onClose: () => void;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState(false);
  const accountBusy = busy?.startsWith(`${account.id}:`);
  const close = () => {
    if (!accountBusy) onClose();
  };

  return (
    <Dialog
      title={`${account.institution} QR code`}
      description={`${methodLabels[account.method]} · ${account.accountNumber}`}
      onClose={close}
      size="sm"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={Boolean(accountBusy)}
              loading={busy === `${account.id}:qr`}
              onClick={() => inputRef.current?.click()}
            >
              Replace QR
            </Button>
            <Button
              variant="danger"
              disabled={Boolean(accountBusy)}
              loading={busy === `${account.id}:remove-qr`}
              onClick={onRemove}
            >
              Remove QR
            </Button>
          </div>
          <Button
            variant="ghost"
            disabled={Boolean(accountBusy)}
            onClick={close}
          >
            Close
          </Button>
        </div>
      }
    >
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex min-h-64 items-center justify-center rounded-xl border border-border-soft bg-white p-4 sm:min-h-80">
        {imageError ? (
          <p
            role="img"
            aria-label={`${account.institution} QR unavailable`}
            className="text-center text-sm text-muted-foreground"
          >
            The QR image could not be loaded.
          </p>
        ) : (
          <img
            src={qr.url}
            width={qr.width}
            height={qr.height}
            alt={`${account.institution} QR payment code`}
            className="max-h-[min(60vh,480px)] max-w-full object-contain"
            onError={() => setImageError(true)}
          />
        )}
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        This is the QR image saved for this payment account.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={Boolean(accountBusy)}
        aria-label={`Replace QR for ${account.institution}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.currentTarget.value = "";
          if (file) onUpload(file);
        }}
      />
    </Dialog>
  );
}

function PaymentAccountFormDialog({
  account,
  onClose,
  onSubmit,
}: {
  account?: StaffPaymentAccount;
  onClose: () => void;
  onSubmit: (
    input: CreatePaymentAccountInput | UpdatePaymentAccountInput,
    qrFile: File | null,
  ) => Promise<void>;
}) {
  const [institution, setInstitution] = useState(account?.institution ?? "");
  const [method, setMethod] = useState<ReceivingAccountSnapshot["method"]>(
    account?.method ?? "BANK_TRANSFER",
  );
  const [accountName, setAccountName] = useState(account?.accountName ?? "");
  const [accountNumber, setAccountNumber] = useState(
    account?.accountNumber ?? "",
  );
  const [instructions, setInstructions] = useState(account?.instructions ?? "");
  const [position, setPosition] = useState(String(account?.position ?? 0));
  const [isActive, setIsActive] = useState(account?.isActive ?? true);
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!institution.trim()) next.institution = "Institution is required.";
    if (!accountName.trim()) next.accountName = "Account name is required.";
    if (!accountNumber) next.accountNumber = "Account number is required.";
    const numericPosition = Number(position);
    if (
      !/^\d+$/.test(position) ||
      !Number.isSafeInteger(numericPosition) ||
      numericPosition < 0 ||
      numericPosition > 10000
    )
      next.position = "Enter a whole number from 0 to 10,000.";
    if (qrFile) {
      const qrError = qrFileError(qrFile);
      if (qrError) next.qr = qrError;
    }
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validate();
    setErrors(validation);
    setError(null);
    if (Object.keys(validation).length) return;
    setSaving(true);
    try {
      await onSubmit(
        {
          institution: institution.trim(),
          method,
          accountName: accountName.trim(),
          accountNumber,
          instructions: instructions.trim() || null,
          position: Number(position),
          isActive,
        },
        qrFile,
      );
    } catch (caught: unknown) {
      setErrors(fieldErrors(caught));
      setError(mutationError(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={account ? "Edit payment account" : "Add payment account"}
      description="Only active accounts appear in guest instructions and new payment-review choices."
      onClose={() => {
        if (!saving) onClose();
      }}
      size="lg"
    >
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Institution" required error={errors.institution}>
            <Input
              value={institution}
              maxLength={100}
              required
              disabled={saving}
              onChange={(event) => setInstitution(event.target.value)}
            />
          </Field>
          <Field label="Method" required error={errors.method}>
            <Select
              value={method}
              disabled={saving}
              onChange={(event) =>
                setMethod(
                  event.target.value as ReceivingAccountSnapshot["method"],
                )
              }
            >
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="E_WALLET">E-wallet</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account name" required error={errors.accountName}>
            <Input
              value={accountName}
              maxLength={150}
              required
              disabled={saving}
              onChange={(event) => setAccountName(event.target.value)}
            />
          </Field>
          <Field label="Account number" required error={errors.accountNumber}>
            <Input
              value={accountNumber}
              maxLength={100}
              required
              disabled={saving}
              onChange={(event) => setAccountNumber(event.target.value)}
            />
          </Field>
        </div>
        <Field label="Guest instructions" error={errors.instructions}>
          <textarea
            value={instructions}
            rows={3}
            disabled={saving}
            onChange={(event) => setInstructions(event.target.value)}
            className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Display position" error={errors.position}>
            <Input
              type="number"
              value={position}
              min={0}
              max={10000}
              step={1}
              disabled={saving}
              onChange={(event) => setPosition(event.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Lower positions appear first.
            </p>
          </Field>
          <Field label="Status" required error={errors.isActive}>
            <Select
              value={isActive ? "active" : "inactive"}
              disabled={saving}
              onChange={(event) => setIsActive(event.target.value === "active")}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </div>
        <Field
          label={account?.qr ? "Replace QR image" : "QR image"}
          error={errors.qr}
        >
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={saving}
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              event.currentTarget.value = "";
              setQrFile(file);
              setErrors((current) => ({ ...current, qr: "" }));
            }}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Optional JPEG, PNG, or WebP image up to 5 MB.
            {qrFile ? ` Selected: ${qrFile.name}` : ""}
          </p>
        </Field>
        <div className="flex justify-end gap-2 border-t border-border-soft pt-4">
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {account ? "Save changes" : "Create account"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
