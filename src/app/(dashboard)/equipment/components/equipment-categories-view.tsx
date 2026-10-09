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
} from "@/components/ui";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";

import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  createEquipmentCategory,
  deleteEquipmentCategory,
  getEquipmentCategory,
  listEquipmentCategories,
  updateEquipmentCategory,
} from "@/lib/equipment/equipment-api";
import type {
  CreateEquipmentCategoryInput,
  EquipmentCategory,
  UpdateEquipmentCategoryInput,
} from "@/lib/equipment/types";
import { EquipmentSectionNav } from "./equipment-section-nav";

type ActiveFilter = "" | "true" | "false";
type DialogState =
  | { type: "create" }
  | {
      type: "details" | "edit" | "status" | "delete";
      category: EquipmentCategory;
    };

function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  if (error.status === 403) return "You do not have permission to do that.";
  if (error.status === 404)
    return "This category no longer exists. Refresh the list and try again.";
  if (error.status === 409)
    return "An equipment category with this name already exists.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The equipment service is temporarily unavailable.";
  return error.message;
}

function getFieldErrors(error: unknown): Record<string, string> {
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

export function EquipmentCategoriesView() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<EquipmentCategory[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const canCreate = hasPermission(user, permissions.equipmentCreate);
  const canUpdate = hasPermission(user, permissions.equipmentUpdate);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listEquipmentCategories({
        search: search || undefined,
        isActive: activeFilter === "" ? undefined : activeFilter === "true",
        page,
        limit: pageSize,
      });
      setCategories(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter, page, pageSize, search]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);
  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }
  async function openDetails(category: EquipmentCategory) {
    setError(null);
    try {
      setDialog({
        type: "details",
        category: await getEquipmentCategory(category.id),
      });
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    }
  }
  function afterMutation(message: string) {
    setDialog(null);
    setNotice(message);
    void loadCategories();
  }

  return (
    <div>
      <PageHeader
        title="Equipment catalog"
        description="Organize equipment profiles into categories. Equipment types and tracked inventory are managed in the following sections."
      >
        {canCreate && (
          <Button onClick={() => setDialog({ type: "create" })}>
            Add category
          </Button>
        )}
      </PageHeader>
      <EquipmentSectionNav active="categories" />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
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
            aria-label="Search equipment categories"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={100}
            placeholder="Search categories"
          />
          <select
            aria-label="Filter categories by status"
            value={activeFilter}
            onChange={(event) => {
              setPage(1);
              setActiveFilter(event.target.value as ActiveFilter);
            }}
            className={selectClasses}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>
      </Card>
      <Card>
        {error ? (
          <ErrorState message={error} onRetry={() => void loadCategories()} />
        ) : isLoading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading equipment categories…
          </p>
        ) : categories.length === 0 ? (
          <EmptyState
            title="No equipment categories found"
            description={
              search || activeFilter
                ? "No categories match the current filters."
                : "Create a category before adding equipment profiles."
            }
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Equipment categories"
                columns={[
                  { width: 300 },
                  { width: 140 },
                  { width: 120 },
                  { width: canUpdate ? 148 : 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead numeric>Equipment types</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sticky className="whitespace-nowrap">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.map((category) => (
                    <TableRow key={category.id}>
                      <TableCell>
                        <p className="font-semibold">
                          <TruncatedText>{category.name}</TruncatedText>
                        </p>
                        <p className="mt-1 max-w-lg text-xs text-muted-foreground">
                          <TruncatedText>
                            {category.description || "No description"}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell numeric className="text-foreground-muted">
                        {category.typeCount}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={category.isActive ? "success" : "neutral"}
                        >
                          {category.isActive ? "Active" : "Inactive"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill name={category.name}>
                          <ActionButton
                            action="details"
                            size="sm"
                            onClick={() => void openDetails(category)}
                          >
                            Details
                          </ActionButton>
                          {canUpdate && (
                            <ActionButton
                              action="edit"
                              size="sm"
                              onClick={() =>
                                setDialog({ type: "edit", category })
                              }
                            >
                              Edit
                            </ActionButton>
                          )}
                          {canUpdate && (
                            <ActionButton
                              action={
                                category.isActive ? "deactivate" : "activate"
                              }
                              size="sm"
                              className="w-24 justify-center"
                              onClick={() =>
                                setDialog({ type: "status", category })
                              }
                            >
                              {category.isActive ? "Deactivate" : "Activate"}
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
        {!isLoading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
            page={page}
            totalPages={totalPages}
            total={total}
            count={categories.length}
            disabled={isLoading}
            onPageChange={setPage}
          />
        )}
      </Card>
      <Card className="mt-5">
        <h2 className="text-base font-bold">
          Workflows awaiting backend integration
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Rental and return logs, guest or booking assignment, fees, deposits,
          and damage reports remain unavailable because the backend does not
          provide those contracts yet.
        </p>
      </Card>

      {dialog?.type === "create" && (
        <CategoryFormDialog
          title="Add equipment category"
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            createEquipmentCategory(input as CreateEquipmentCategoryInput)
          }
          onSaved={() =>
            afterMutation("Equipment category created successfully.")
          }
        />
      )}
      {dialog?.type === "edit" && (
        <CategoryFormDialog
          title="Edit equipment category"
          category={dialog.category}
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            updateEquipmentCategory(dialog.category.id, input)
          }
          onSaved={() =>
            afterMutation("Equipment category updated successfully.")
          }
        />
      )}
      {dialog?.type === "details" && (
        <CategoryDetailsDialog
          category={dialog.category}
          canUpdate={canUpdate}
          onClose={() => setDialog(null)}
          onEdit={() => setDialog({ type: "edit", category: dialog.category })}
          onDelete={() =>
            setDialog({ type: "delete", category: dialog.category })
          }
        />
      )}
      {dialog?.type === "status" && (
        <CategoryStatusDialog
          category={dialog.category}
          onClose={() => setDialog(null)}
          onSaved={() =>
            afterMutation(
              dialog.category.isActive
                ? "Equipment category deactivated."
                : "Equipment category activated.",
            )
          }
        />
      )}
      {dialog?.type === "delete" && (
        <CategoryDeleteDialog
          category={dialog.category}
          onClose={() => setDialog(null)}
          onSaved={() =>
            afterMutation("Equipment category deleted permanently.")
          }
        />
      )}
    </div>
  );
}

function CategoryFormDialog({
  title,
  category,
  onClose,
  onSubmit,
  onSaved,
}: {
  title: string;
  category?: EquipmentCategory;
  onClose: () => void;
  onSubmit: (
    input: CreateEquipmentCategoryInput | UpdateEquipmentCategoryInput,
  ) => Promise<EquipmentCategory>;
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
    const description = String(data.get("description") || "").trim() || null;
    const input: CreateEquipmentCategoryInput | UpdateEquipmentCategoryInput =
      category
        ? {
            ...(name !== category.name && { name }),
            ...(description !== category.description && { description }),
          }
        : { name, description };
    if (category && !Object.keys(input).length) {
      setError("No category details were changed.");
      return;
    }
    setIsSubmitting(true);
    try {
      await onSubmit(input);
      onSaved();
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      setFieldErrors(fields);
      if (!Object.keys(fields).length) setError(getErrorMessage(caught));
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
            defaultValue={category?.name}
            minLength={1}
            maxLength={100}
            required
          />
          <FieldError message={fieldErrors.name} />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            defaultValue={category?.description ?? ""}
            maxLength={500}
            rows={4}
            className={textareaClasses}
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
              : category
                ? "Save changes"
                : "Create category"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function CategoryDetailsDialog({
  category,
  canUpdate,
  onClose,
  onEdit,
  onDelete,
}: {
  category: EquipmentCategory;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Dialog title="Equipment category details" onClose={onClose}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="Name" value={category.name} />
        <Detail
          label="Status"
          value={category.isActive ? "Active" : "Inactive"}
        />
        <Detail label="Equipment types" value={String(category.typeCount)} />
        <div className="sm:col-span-2">
          <Detail
            label="Description"
            value={category.description || "No description"}
          />
        </div>
      </dl>
      {canUpdate && (
        <div className="mt-6 flex justify-end border-t border-border-soft pt-4">
          <div className="flex flex-wrap gap-2">
            {!category.isActive && (
              <ActionButton
                action="delete"
                size="md"
                type="button"
                onClick={onDelete}
              >
                Delete permanently
              </ActionButton>
            )}
            <Button type="button" onClick={onEdit}>
              Edit category
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function CategoryDeleteDialog({
  category,
  onClose,
  onSaved,
}: {
  category: EquipmentCategory;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await deleteEquipmentCategory(category.id);
      onSaved();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog title="Delete equipment category" onClose={onClose}>
      <p className="text-sm leading-6 text-muted-foreground">
        Permanently delete{" "}
        <span className="font-semibold">{category.name}</span>? This cannot be
        undone. Deactivate the category first if it is still active.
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
        <ActionButton
          action="delete"
          size="md"
          type="button"

          disabled={isSubmitting}
          onClick={() => void submit()}
        >
          {isSubmitting ? "Deleting..." : "Delete permanently"}
        </ActionButton>
      </div>
    </Dialog>
  );
}

function CategoryStatusDialog({
  category,
  onClose,
  onSaved,
}: {
  category: EquipmentCategory;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nextActive = !category.isActive;
  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await updateEquipmentCategory(category.id, { isActive: nextActive });
      onSaved();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog
      title={
        nextActive
          ? "Activate equipment category"
          : "Deactivate equipment category"
      }
      onClose={onClose}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        {nextActive
          ? `Make ${category.name} available for equipment profiles?`
          : `Deactivate ${category.name}? All active equipment types in this category must be deactivated first.`}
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
        <ActionButton
          size="md"
          action={nextActive ? "activate" : "deactivate"}
          type="button"
          disabled={isSubmitting}
          onClick={() => void submit()}
        >
          {isSubmitting ? "Saving…" : nextActive ? "Activate" : "Deactivate"}
        </ActionButton>
      </div>
    </Dialog>
  );
}

const selectClasses =
  "w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
const textareaClasses =
  "w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center gap-4 text-center">
      <p role="alert" className="text-sm text-destructive">
        {message}
      </p>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1.5 block text-xs font-normal text-destructive">
      {message}
    </span>
  ) : null;
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
