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
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";

import { ApiRequestError, getValidationErrorMessage } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { getGuest, listGuests, updateGuest } from "@/lib/guests/guests-api";
import type {
  GuestProfile,
  GuestProfileDetail,
  UpdateGuestProfileInput,
} from "@/lib/guests/types";
import { philippinePhoneError } from "@/lib/reservations/create-booking";

const duplicateGuestEmailMessage =
  "This email is already used by another guest. Choose a different email.";

function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "Guest profiles could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this action.";
  if (error.status === 404) return "This guest profile no longer exists.";
  return error.message;
}
type GuestEditValues = Required<
  Omit<UpdateGuestProfileInput, "address" | "email">
> & {
  address: string;
  email: string;
};
type GuestEditErrors = Partial<Record<keyof GuestEditValues, string>>;

function guestEmail(value: string | null) {
  return value?.trim().toLowerCase() || null;
}

async function guestEmailIsInUse(email: string, currentGuestId: string) {
  let page = 1;
  while (true) {
    const result = await listGuests({
      search: email.slice(0, 200),
      page,
      limit: 100,
    });
    if (
      result.data.some(
        (item) =>
          item.id !== currentGuestId && guestEmail(item.email) === email,
      )
    )
      return true;
    if (page >= result.pagination.totalPages) return false;
    page += 1;
  }
}

function validEmail(value: string) {
  const input = document.createElement("input");
  input.type = "email";
  input.value = value;
  return input.validity.valid;
}

function guestEditErrors(values: GuestEditValues): GuestEditErrors {
  const errors: GuestEditErrors = {};
  const firstName = values.firstName.trim();
  const lastName = values.lastName.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const address = values.address.trim();

  if (!firstName) errors.firstName = "First name is required.";
  else if (firstName.length > 100)
    errors.firstName = "Use no more than 100 characters.";
  if (!lastName) errors.lastName = "Last name is required.";
  else if (lastName.length > 100)
    errors.lastName = "Use no more than 100 characters.";
  if (email) {
    if (values.email.length > 320)
      errors.email = "Use no more than 320 characters.";
    else if (!validEmail(email)) errors.email = "Enter a valid email address.";
  }
  if (!phone) errors.phone = "Phone is required.";
  else if (values.phone.length < 7) errors.phone = "Use at least 7 characters.";
  else if (values.phone.length > 30)
    errors.phone = "Use no more than 30 characters.";
  else {
    const phoneError = philippinePhoneError(values.phone);
    if (phoneError) errors.phone = phoneError;
  }
  if (address.length > 500) errors.address = "Use no more than 500 characters.";
  return errors;
}

function guestEditField(value: unknown): keyof GuestEditValues | null {
  switch (value) {
    case "firstName":
    case "lastName":
    case "email":
    case "phone":
    case "address":
      return value;
    default:
      return null;
  }
}

function guestServerFieldErrors(error: ApiRequestError): GuestEditErrors {
  const errors: GuestEditErrors = {};
  for (const issue of error.body?.errors ?? []) {
    const field = guestEditField(issue.path[0]);
    if (field) errors[field] = getValidationErrorMessage(issue);
  }
  return errors;
}

function invalidFieldClass(error?: string) {
  return error
    ? "border-destructive focus:border-destructive focus:ring-destructive/30"
    : "";
}
function date(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(value.length === 10 ? `${value}T00:00:00+08:00` : value));
}
function money(value: string) {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

export function GuestsView() {
  const { user } = useAuth();
  const canUpdate = hasPermission(user, permissions.guestsUpdate);
  const [items, setItems] = useState<GuestProfile[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<GuestProfileDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listGuests({
        search: search || undefined,
        page,
        limit: pageSize,
      });
      if (version !== requestVersion.current) return;
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      if (version === requestVersion.current) setError(message(caught));
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [page, pageSize, search]);
  useEffect(() => {
    void load();
    return () => {
      requestVersion.current += 1;
    };
  }, [load]);
  function applySearch(value: string) {
    const next = value.trim();
    requestVersion.current += 1;
    if (page === 1 && search === next) void load();
    else {
      setPage(1);
      setSearch(next);
    }
  }
  async function details(profile: GuestProfile) {
    setLoadingId(profile.id);
    setError(null);
    try {
      setSelected(await getGuest(profile.id));
    } catch (caught) {
      setError(message(caught));
    } finally {
      setLoadingId(null);
    }
  }
  return (
    <div>
      <PageHeader
        title="Guest directory"
        description="View canonical guest profiles and their contract-backed reservation history. Profiles are created by reservation workflows."
      />
      <Card className="mb-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            applySearch(searchInput);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <Input
            value={searchInput}
            onChange={(event) => {
              const value = event.target.value;
              setSearchInput(value);
              if (!value.trim() && search) applySearch("");
            }}
            placeholder="Search name, email, or phone"
            aria-label="Search guests"
            maxLength={200}
          />
          <Button type="submit" variant="primary">
            Search
          </Button>
          {search && (
            <Button
              variant="ghost"
              onClick={() => {
                setSearchInput("");
                applySearch("");
              }}
            >
              Clear
            </Button>
          )}
        </form>
      </Card>
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Card>
        {loading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading guest profiles&hellip;
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No guest profiles found"
            description={
              search
                ? "No profiles match the current search."
                : "Guest profiles created through reservation workflows will appear here."
            }
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Guests"
                columns={[
                  { width: 220 },
                  { width: 260 },
                  { width: 120 },
                  { width: 170 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Guest</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead numeric>Reservations</TableHead>
                    <TableHead>Last reservation</TableHead>
                    <TableHead sticky>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-semibold">
                        <TruncatedText>
                          {item.firstName} {item.lastName}
                        </TruncatedText>
                      </TableCell>
                      <TableCell>
                        <p>
                          <TruncatedText>{item.email ?? "—"}</TruncatedText>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>{item.phone}</TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell numeric>{item.reservationCount}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.lastReservationAt
                          ? date(item.lastReservationAt)
                          : "None"}
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="view"
                            size="sm"
                            loading={loadingId === item.id}
                            onClick={() => void details(item)}
                          >
                            View
                          </ActionButton>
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
            count={items.length}
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>
      {selected && !editing && (
        <GuestDetails
          guest={selected}
          canUpdate={canUpdate}
          onClose={() => setSelected(null)}
          onEdit={() => setEditing(true)}
        />
      )}
      {selected && editing && (
        <GuestEdit
          guest={selected}
          onClose={() => setEditing(false)}
          onSaved={async () => {
            const refreshed = await getGuest(selected.id);
            setSelected(refreshed);
            setEditing(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

function GuestDetails({
  guest,
  canUpdate,
  onClose,
  onEdit,
}: {
  guest: GuestProfileDetail;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <Dialog title={`${guest.firstName} ${guest.lastName}`} onClose={onClose}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="Email" value={guest.email ?? "—"} />
        <Detail label="Phone" value={guest.phone} />
        <Detail label="Address" value={guest.address ?? "Not provided"} />
        <Detail label="Reservations" value={String(guest.reservationCount)} />
      </dl>
      {canUpdate && (
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" onClick={onEdit}>
            Correct profile
          </Button>
        </div>
      )}
      <section className="mt-5 border-t border-border-soft pt-5">
        <h3 className="text-sm font-semibold">Reservation history</h3>
        {guest.reservations.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No reservation history is available.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {guest.reservations.map((item) => (
              <li
                key={item.id}
                className="rounded-lg bg-background px-3 py-3 text-sm"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <b>
                    {item.bookingReference} · {item.packageName}
                  </b>
                  <StatusBadge tone={statusTone(item.status)}>
                    {item.status}
                  </StatusBadge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {date(item.startDate)}
                  {item.endDate !== item.startDate
                    ? ` – ${date(item.endDate)}`
                    : ""}{" "}
                  · {item.guestCount} guests · {money(item.totalAmount)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Dialog>
  );
}

function GuestEdit({
  guest,
  onClose,
  onSaved,
}: {
  guest: GuestProfileDetail;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [values, setValues] = useState<GuestEditValues>({
    firstName: guest.firstName,
    lastName: guest.lastName,
    email: guest.email ?? "",
    phone: guest.phone,
    address: guest.address ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<GuestEditErrors>({});
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setErrors({});
    const nextErrors = guestEditErrors(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setBusy(true);
    const email = guestEmail(values.email);
    try {
      if (
        email &&
        email !== guestEmail(guest.email) &&
        (await guestEmailIsInUse(email, guest.id))
      ) {
        setErrors({ email: duplicateGuestEmailMessage });
        return;
      }
      await updateGuest(guest.id, {
        ...values,
        email,
        address: values.address.trim() || null,
      });
      await onSaved();
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        setErrors({ email: duplicateGuestEmailMessage });
      } else if (caught instanceof ApiRequestError) {
        const fieldErrors = guestServerFieldErrors(caught);
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).length === 0) setError(message(caught));
      } else {
        setError(message(caught));
      }
    } finally {
      setBusy(false);
    }
  }
  const set = (key: keyof GuestEditValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError(null);
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };
  return (
    <Dialog title="Correct guest profile" onClose={onClose}>
      <p className="mb-4 text-sm text-muted-foreground">
        Changes update canonical contact information only; historical
        reservation snapshots remain unchanged.
      </p>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive sm:col-span-2"
          >
            {error}
          </p>
        )}
        <Field label="First name" required error={errors.firstName}>
          <Input
            name="firstName"
            value={values.firstName}
            onChange={(event) => set("firstName", event.target.value)}
            maxLength={100}
            required
            disabled={busy}
            aria-invalid={Boolean(errors.firstName)}
            className={invalidFieldClass(errors.firstName)}
          />
        </Field>
        <Field label="Last name" required error={errors.lastName}>
          <Input
            name="lastName"
            value={values.lastName}
            onChange={(event) => set("lastName", event.target.value)}
            maxLength={100}
            required
            disabled={busy}
            aria-invalid={Boolean(errors.lastName)}
            className={invalidFieldClass(errors.lastName)}
          />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input
            name="email"
            type="email"
            value={values.email}
            onChange={(event) => set("email", event.target.value)}
            maxLength={320}
            autoComplete="email"
            disabled={busy}
            aria-invalid={Boolean(errors.email)}
            className={invalidFieldClass(errors.email)}
          />
        </Field>
        <Field label="Phone" required error={errors.phone}>
          <Input
            name="phone"
            type="tel"
            minLength={7}
            maxLength={30}
            required
            pattern="[0-9+() -]*"
            autoComplete="tel"
            value={values.phone}
            onChange={(event) =>
              set(
                "phone",
                event.target.value.replace(/[^0-9+() -]/g, "").slice(0, 30),
              )
            }
            disabled={busy}
            aria-invalid={Boolean(errors.phone)}
            className={invalidFieldClass(errors.phone)}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Address" error={errors.address}>
            <textarea
              name="address"
              value={values.address}
              onChange={(event) => set("address", event.target.value)}
              maxLength={500}
              rows={3}
              disabled={busy}
              aria-invalid={Boolean(errors.address)}
              className={`w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30 ${invalidFieldClass(errors.address)}`}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-border-soft pt-4 sm:col-span-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save corrections"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words">{value}</dd>
    </div>
  );
}
