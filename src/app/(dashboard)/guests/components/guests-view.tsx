"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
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
import { getGuest, listGuests, updateGuest } from "@/lib/guests/guests-api";
import type {
  GuestProfile,
  GuestProfileDetail,
  UpdateGuestProfileInput,
} from "@/lib/guests/types";

function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "Guest profiles could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this action.";
  if (error.status === 404) return "This guest profile no longer exists.";
  if (error.status === 409) return error.message;
  return error.message;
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
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<GuestProfileDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listGuests({
        search: search || undefined,
        page,
        limit: 20,
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setError(message(caught));
    } finally {
      setLoading(false);
    }
  }, [page, search]);
  useEffect(() => {
    void load();
  }, [load]);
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
      <PageHeader title="Guest directory" />
      <p className="mb-5 text-sm text-muted-foreground">
        View canonical guest profiles and their contract-backed reservation
        history. Profiles are created by reservation workflows.
      </p>
      <Card className="mb-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, email, or phone"
            aria-label="Search guests"
            maxLength={200}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
          {search && (
            <Button
              variant="ghost"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setPage(1);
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-180 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Guest</th>
                    <th className="px-3 py-3 font-semibold">Contact</th>
                    <th className="px-3 py-3 font-semibold">Reservations</th>
                    <th className="px-3 py-3 font-semibold">
                      Last reservation
                    </th>
                    <th className="px-3 py-3 text-right font-semibold">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="px-3 py-4 font-semibold">
                        {item.firstName} {item.lastName}
                      </td>
                      <td className="px-3 py-4">
                        <p>{item.email}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.phone}
                        </p>
                      </td>
                      <td className="px-3 py-4">{item.reservationCount}</td>
                      <td className="px-3 py-4 text-muted-foreground">
                        {item.lastReservationAt
                          ? date(item.lastReservationAt)
                          : "None"}
                      </td>
                      <td className="px-3 py-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={loadingId === item.id}
                          onClick={() => void details(item)}
                        >
                          {loadingId === item.id ? "Loading…" : "View"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "guest" : "guests"}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {Math.max(totalPages, 1)}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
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
        <Detail label="Email" value={guest.email} />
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
  const [values, setValues] = useState<
    Required<Omit<UpdateGuestProfileInput, "address">> & { address: string }
  >({
    firstName: guest.firstName,
    lastName: guest.lastName,
    email: guest.email,
    phone: guest.phone,
    address: guest.address ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await updateGuest(guest.id, {
        ...values,
        address: values.address.trim() || null,
      });
      await onSaved();
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(false);
    }
  }
  const set = (key: keyof typeof values, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));
  return (
    <Dialog title="Correct guest profile" onClose={onClose}>
      <p className="mb-4 text-sm text-muted-foreground">
        Changes update canonical contact information only; historical
        reservation snapshots remain unchanged.
      </p>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive sm:col-span-2"
          >
            {error}
          </p>
        )}
        <Field label="First name" required>
          <Input
            value={values.firstName}
            onChange={(event) => set("firstName", event.target.value)}
            maxLength={100}
            required
          />
        </Field>
        <Field label="Last name" required>
          <Input
            value={values.lastName}
            onChange={(event) => set("lastName", event.target.value)}
            maxLength={100}
            required
          />
        </Field>
        <Field label="Email" required>
          <Input
            type="email"
            value={values.email}
            onChange={(event) => set("email", event.target.value)}
            maxLength={320}
            required
          />
        </Field>
        <Field label="Phone" required>
          <Input
            value={values.phone}
            onChange={(event) => set("phone", event.target.value)}
            minLength={7}
            maxLength={30}
            required
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Address">
            <textarea
              value={values.address}
              onChange={(event) => set("address", event.target.value)}
              maxLength={500}
              rows={3}
              className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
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
