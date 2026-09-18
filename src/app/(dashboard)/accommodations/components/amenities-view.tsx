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
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import {
  createAmenity,
  listAmenities,
  updateAmenity,
} from "@/lib/accommodations/accommodations-api";
import type {
  Amenity,
  CreateAmenityInput,
  UpdateAmenityInput,
} from "@/lib/accommodations/types";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { AccommodationSectionNav } from "./accommodation-section-nav";

type ActiveFilter = "" | "true" | "false";

function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "The request could not be completed. Please try again.";
  }
  if (error.status === 403) return "You do not have permission to do that.";
  if (error.status === 404)
    return "This amenity no longer exists. Refresh the list and try again.";
  if (error.status === 409) return "An amenity with this name already exists.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The accommodation service is temporarily unavailable.";
  return error.message;
}

function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .filter((issue) => typeof issue.path[0] === "string")
      .map((issue) => [String(issue.path[0]), issue.message]),
  );
}

export function AmenitiesView() {
  const { user } = useAuth();
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingAmenity, setEditingAmenity] = useState<Amenity | null>(null);
  const [statusAmenity, setStatusAmenity] = useState<Amenity | null>(null);
  const canCreate = hasPermission(user, permissions.accommodationsCreate);
  const canUpdate = hasPermission(user, permissions.accommodationsUpdate);

  const loadAmenities = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listAmenities({
        search: search || undefined,
        isActive: activeFilter === "" ? undefined : activeFilter === "true",
        page,
        limit: 20,
      });
      setAmenities(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter, page, search]);

  useEffect(() => {
    void loadAmenities();
  }, [loadAmenities]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  return (
    <div>
      <PageHeader
        title="Accommodation administration"
        description="Manage accommodation types, physical units, and amenities."
      >
        {canCreate && (
          <Button onClick={() => setIsCreateOpen(true)}>Add amenity</Button>
        )}
      </PageHeader>

      <AccommodationSectionNav active="amenities" />

      <div className="mb-5">
        <h2 className="text-lg font-bold">Amenities</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the features that can be assigned to accommodation types.
        </p>
      </div>

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}

      <Card className="mb-4">
        <form
          onSubmit={applySearch}
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_auto]"
        >
          <Input
            aria-label="Search amenities"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={100}
            placeholder="Search amenities"
          />
          <select
            aria-label="Filter amenities by status"
            value={activeFilter}
            onChange={(event) => {
              setPage(1);
              setActiveFilter(event.target.value as ActiveFilter);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </Card>

      <Card>
        {error ? (
          <div className="flex min-h-52 flex-col items-center justify-center gap-4 text-center">
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadAmenities()}
            >
              Retry
            </Button>
          </div>
        ) : isLoading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading amenities…
          </p>
        ) : amenities.length === 0 ? (
          <EmptyState
            title="No amenities found"
            description={
              search || activeFilter
                ? "No amenities match the current filters."
                : "Amenities created for accommodation types will appear here."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-180 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Name</th>
                    <th className="px-3 py-3 font-semibold">Description</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    {canUpdate && (
                      <th className="w-72 px-3 py-3 text-right font-semibold whitespace-nowrap">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {amenities.map((amenity) => (
                    <tr
                      key={amenity.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="px-3 py-4 font-semibold text-foreground">
                        {amenity.name}
                      </td>
                      <td className="max-w-xl px-3 py-4 text-foreground-muted">
                        {amenity.description || "No description"}
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge
                          tone={amenity.isActive ? "success" : "neutral"}
                        >
                          {amenity.isActive ? "Active" : "Inactive"}
                        </StatusBadge>
                      </td>
                      {canUpdate && (
                        <td className="w-72 px-3 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setEditingAmenity(amenity)}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              className="w-24 justify-center"
                              onClick={() => setStatusAmenity(amenity)}
                            >
                              {amenity.isActive ? "Deactivate" : "Activate"}
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "amenity" : "amenities"}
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

      {isCreateOpen && (
        <AmenityFormDialog
          title="Add amenity"
          onClose={() => setIsCreateOpen(false)}
          onSubmit={(input) => createAmenity(input as CreateAmenityInput)}
          onSaved={() => {
            setIsCreateOpen(false);
            setNotice("Amenity created successfully.");
            if (page === 1) void loadAmenities();
            else setPage(1);
          }}
        />
      )}

      {editingAmenity && (
        <AmenityFormDialog
          title="Edit amenity"
          amenity={editingAmenity}
          onClose={() => setEditingAmenity(null)}
          onSubmit={(input) => updateAmenity(editingAmenity.id, input)}
          onSaved={() => {
            setEditingAmenity(null);
            setNotice("Amenity updated successfully.");
            void loadAmenities();
          }}
        />
      )}

      {statusAmenity && (
        <AmenityStatusDialog
          amenity={statusAmenity}
          onClose={() => setStatusAmenity(null)}
          onSaved={() => {
            setStatusAmenity(null);
            setNotice(
              statusAmenity.isActive
                ? "Amenity deactivated successfully."
                : "Amenity activated successfully.",
            );
            void loadAmenities();
          }}
        />
      )}
    </div>
  );
}

function AmenityFormDialog({
  title,
  amenity,
  onClose,
  onSubmit,
  onSaved,
}: {
  title: string;
  amenity?: Amenity;
  onClose: () => void;
  onSubmit: (
    input: CreateAmenityInput | UpdateAmenityInput,
  ) => Promise<Amenity>;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const description = String(data.get("description") || "").trim();
    const normalizedDescription = description || null;
    const input: CreateAmenityInput | UpdateAmenityInput = amenity
      ? {
          ...(name !== amenity.name && { name }),
          ...(normalizedDescription !== amenity.description && {
            description: normalizedDescription,
          }),
        }
      : { name, description: normalizedDescription };

    if (amenity && Object.keys(input).length === 0) {
      setError("No amenity details were changed.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(input);
      onSaved();
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Field label="Name" required>
          <Input
            name="name"
            defaultValue={amenity?.name}
            minLength={1}
            maxLength={100}
            required
          />
          <FieldError message={fieldErrors.name} />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            defaultValue={amenity?.description ?? ""}
            maxLength={500}
            rows={4}
            className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 font-body text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-3 focus:ring-primary/30"
          />
          <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
            Optional, up to 500 characters.
          </span>
          <FieldError message={fieldErrors.description} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? "Saving…"
              : amenity
                ? "Save changes"
                : "Create amenity"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function AmenityStatusDialog({
  amenity,
  onClose,
  onSaved,
}: {
  amenity: Amenity;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nextActive = !amenity.isActive;

  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await updateAmenity(amenity.id, { isActive: nextActive });
      onSaved();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog
      title={nextActive ? "Activate amenity" : "Deactivate amenity"}
      onClose={onClose}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        {nextActive ? "Make" : "Stop making"} {amenity.name} available for
        accommodation-type configuration?
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant={nextActive ? "primary" : "danger"}
          disabled={isSubmitting}
          onClick={() => void submit()}
        >
          {isSubmitting ? "Saving…" : nextActive ? "Activate" : "Deactivate"}
        </Button>
      </div>
    </Dialog>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1.5 block text-xs font-normal text-destructive">
      {message}
    </span>
  ) : null;
}
