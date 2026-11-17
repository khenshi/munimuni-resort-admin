"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import { PackageSectionToolbar } from "./package-section-toolbar";
import { ApiRequestError } from "@/lib/api";
import {
  ActionButton,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  StatusBadge,
} from "@/components/ui";
import {
  createPackagePriceRule,
  listPackagePriceRules,
  updatePackagePriceRule,
} from "@/lib/packages/price-rules-api";
import type {
  PackagePriceRule,
  PackagePriceRuleStatus,
  PackagePriceRuleUnit,
  PackagePriceRuleWeekday,
} from "@/lib/packages/price-rules-types";
import { listPackages } from "@/lib/packages/packages-api";
import type { StaffPackage } from "@/lib/packages/types";

const moneyPattern = /^\d{1,10}(?:\.\d{1,2})?$/;
const decimalInputPattern = /^\d{1,10}(?:\.\d{1,2})?$/;
const weekdays: PackagePriceRuleWeekday[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

const weekdayLabels: Record<PackagePriceRuleWeekday, string> = {
  SUNDAY: "Sunday",
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
};

type SeasonalFormState = {
  name: string;
  kind: PackagePriceRule["kind"];
  startDate: string;
  endDate: string;
  weekdays: PackagePriceRuleWeekday[];
  packagePrices: Array<{ packageId: string; amount: string }>;
  status: PackagePriceRuleStatus;
};

type SeasonalPackagePrice = {
  package: StaffPackage;
  rules: PackagePriceRule[];
  amount: string;
  unit: PackagePriceRuleUnit;
  weekdays: PackagePriceRuleWeekday[];
};

type SeasonalPricingGroup = {
  key: string;
  packages: SeasonalPackagePrice[];
  rules: PackagePriceRule[];
  name: string;
  kind: PackagePriceRule["kind"];
  startDate: string | null;
  endDate: string | null;
  weekdays: PackagePriceRuleWeekday[];
  status: PackagePriceRule["status"];
};

type QuickAdjustmentMode = "flat" | "percentage";
type QuickAdjustmentDirection = "increase" | "decrease";

type SeasonalPackageEntry = {
  packageId: string;
  amount: string;
  package: StaffPackage;
};

type SeasonalSavePayload = {
  name: string;
  kind: PackagePriceRule["kind"];
  packageEntries: SeasonalPackageEntry[];
  editor: "create" | SeasonalPricingGroup;
};

type SeasonalOverlapConflict = {
  packageId: string;
  packageName: string;
  ruleId: string;
  ruleName: string;
  weekday: PackagePriceRuleWeekday | null;
  existingAmount: string;
  existingStartDate: string | null;
  existingEndDate: string | null;
  proposedAmount: string;
};

function compatibleUnit(item: StaffPackage): PackagePriceRuleUnit {
  if (item.type === "OVERNIGHT") return "PER_NIGHT";
  return item.pricingMode === "PER_PERSON" ? "PER_GUEST" : "PER_PACKAGE";
}

function unitLabel(unit: PackagePriceRuleUnit): string {
  return {
    PER_PACKAGE: "Per package",
    PER_NIGHT: "Per night",
    PER_GUEST: "Per guest",
  }[unit];
}

function formatMoney(amount: string): string {
  const [whole, fraction = ""] = amount.split(".");
  const formattedWhole = (whole || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `₱${formattedWhole}.${fraction.padEnd(2, "0").slice(0, 2)}`;
}

function sanitizeMoneyInput(value: string): string {
  const decimalIndex = value.indexOf(".");
  const integerPart = value
    .slice(0, decimalIndex === -1 ? undefined : decimalIndex)
    .replace(/\D/g, "")
    .slice(0, 10);
  if (decimalIndex === -1) return integerPart;
  const fractionPart = value
    .slice(decimalIndex + 1)
    .replace(/\D/g, "")
    .slice(0, 2);
  return `${integerPart}.${fractionPart}`;
}

function parseScaledDecimal(value: string, scale: number): bigint | null {
  const normalized = value.trim();
  if (!decimalInputPattern.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  return (
    BigInt(whole) * BigInt(10 ** scale) +
    BigInt(fraction.padEnd(scale, "0").slice(0, scale) || "0")
  );
}

function formatCents(cents: bigint): string | null {
  if (cents < BigInt(0)) return null;
  const whole = cents / BigInt(100);
  const fraction = (cents % BigInt(100)).toString().padStart(2, "0");
  const result = `${whole.toString()}.${fraction}`;
  return moneyPattern.test(result) ? result : null;
}

export function calculateAdjustedSeasonalPrice(
  originalPrice: string,
  mode: QuickAdjustmentMode,
  adjustmentAmount: string,
  direction: QuickAdjustmentDirection = "increase",
): string | null {
  const originalCents = parseScaledDecimal(originalPrice, 2);
  const adjustment = parseScaledDecimal(adjustmentAmount, 2);
  if (originalCents === null || adjustment === null) return null;
  const signedAdjustment = direction === "decrease" ? -adjustment : adjustment;

  if (mode === "flat") return formatCents(originalCents + signedAdjustment);

  const percentageScale = BigInt(10000);
  const adjustedCents =
    (originalCents * (percentageScale + signedAdjustment) + BigInt(5000)) /
    percentageScale;
  return formatCents(adjustedCents);
}

function shiftIsoDate(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) return value;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function nullableExclusiveEndDate(value: string): string | null {
  return value ? shiftIsoDate(value, 1) : null;
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The seasonal pricing request could not be completed.";
  if (error.status === 400 || error.status === 422)
    return error.message || "The seasonal pricing details are invalid.";
  if (error.status === 403)
    return "You do not have permission to manage seasonal pricing.";
  if (error.status === 404)
    return "This package or seasonal pricing rule no longer exists.";
  if (error.status === 409)
    return "These dates overlap another active seasonal pricing rule.";
  return error.message;
}

function emptyForm(): SeasonalFormState {
  return {
    name: "",
    kind: "WEEKDAY",
    startDate: "",
    endDate: "",
    weekdays: [],
    packagePrices: [{ packageId: "", amount: "" }],
    status: "ACTIVE",
  };
}

function formFromGroup(group: SeasonalPricingGroup): SeasonalFormState {
  return {
    name: group.name,
    kind: group.kind,
    startDate: group.startDate ?? "",
    endDate: group.endDate ? shiftIsoDate(group.endDate, -1) : "",
    weekdays: group.weekdays,
    packagePrices: group.packages.map((entry) => ({
      packageId: entry.package.id,
      amount: entry.amount,
    })),
    status: group.status,
  };
}

function groupRules(
  rulesByPackage: Array<{ package: StaffPackage; rules: PackagePriceRule[] }>,
): SeasonalPricingGroup[] {
  const packageGroups = new Map<string, SeasonalPackagePrice>();

  for (const { package: item, rules } of rulesByPackage) {
    for (const rule of rules) {
      const key = [
        rule.packageId,
        rule.name,
        rule.amount,
        rule.unit,
        rule.kind,
        rule.startDate ?? "",
        rule.endDate ?? "",
        rule.status,
      ].join("|");
      const existing = packageGroups.get(key);
      if (existing) {
        if (rule.dayOfWeek) existing.weekdays.push(rule.dayOfWeek);
        existing.rules.push(rule);
        continue;
      }
      packageGroups.set(key, {
        package: item,
        rules: [rule],
        amount: rule.amount,
        unit: rule.unit,
        weekdays: rule.dayOfWeek ? [rule.dayOfWeek] : [],
      });
    }
  }

  const groups = new Map<string, SeasonalPricingGroup>();
  for (const packageGroup of packageGroups.values()) {
    const firstRule = packageGroup.rules[0];
    const normalizedWeekdays = weekdays.filter((weekday) =>
      packageGroup.weekdays.includes(weekday),
    );
    const key = [
      firstRule.name,
      firstRule.kind,
      firstRule.startDate ?? "",
      firstRule.endDate ?? "",
      firstRule.status,
      normalizedWeekdays.join(","),
    ].join("|");
    const existing = groups.get(key);
    if (existing) {
      existing.packages.push(packageGroup);
      existing.rules.push(...packageGroup.rules);
      continue;
    }
    groups.set(key, {
      key,
      packages: [packageGroup],
      rules: [...packageGroup.rules],
      name: firstRule.name,
      kind: firstRule.kind,
      startDate: firstRule.startDate,
      endDate: firstRule.endDate,
      weekdays: normalizedWeekdays,
      status: firstRule.status,
    });
  }

  return [...groups.values()].sort((left, right) => {
    const nameOrder = left.name.localeCompare(right.name);
    if (nameOrder !== 0) return nameOrder;
    return (left.startDate ?? "").localeCompare(right.startDate ?? "");
  });
}

function scopeLabel(group: SeasonalPricingGroup): string {
  const endDate = group.endDate ? shiftIsoDate(group.endDate, -1) : "Open";
  const dates = `${group.startDate ?? "Open"} to ${endDate}`;
  return dates;
}

export function SeasonalPricingView({
  canUpdate,
  toolbarTarget,
}: {
  canUpdate: boolean;
  toolbarTarget?: HTMLElement | null;
}) {
  const [packages, setPackages] = useState<StaffPackage[]>([]);
  const [groups, setGroups] = useState<SeasonalPricingGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editor, setEditor] = useState<"create" | SeasonalPricingGroup | null>(
    null,
  );
  const [form, setForm] = useState<SeasonalFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [adjustmentMode, setAdjustmentMode] =
    useState<QuickAdjustmentMode>("flat");
  const [adjustmentDirection, setAdjustmentDirection] =
    useState<QuickAdjustmentDirection>("increase");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);
  const [overlapConfirmation, setOverlapConfirmation] = useState<{
    conflicts: SeasonalOverlapConflict[];
    payload: SeasonalSavePayload;
  } | null>(null);
  const closeEditor = useCallback(() => {
    if (!saving) {
      setEditor(null);
      setOverlapConfirmation(null);
    }
  }, [saving]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const packageResult = await listPackages({ page: 1, limit: 100 });
      const packageRules = await Promise.all(
        packageResult.data.map(async (item) => ({
          package: item,
          rules: await listPackagePriceRules(item.id),
        })),
      );
      setPackages(packageResult.data);
      setGroups(groupRules(packageRules));
    } catch (caught: unknown) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const packageOptions = useMemo(
    () =>
      packages.map((item) => ({
        item,
        label: `${item.name} · ${item.type === "OVERNIGHT" ? "Overnight" : "Day tour"}`,
      })),
    [packages],
  );

  function openCreate() {
    setError(null);
    setNotice(null);
    setForm(emptyForm());
    setAdjustmentMode("flat");
    setAdjustmentDirection("increase");
    setAdjustmentAmount("");
    setAdjustmentError(null);
    setEditor("create");
  }

  function openEdit(group: SeasonalPricingGroup) {
    setError(null);
    setNotice(null);
    setForm(formFromGroup(group));
    setAdjustmentMode("flat");
    setAdjustmentDirection("increase");
    setAdjustmentAmount("");
    setAdjustmentError(null);
    setEditor(group);
  }

  function setField<K extends keyof SeasonalFormState>(
    key: K,
    value: SeasonalFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setPackagePrice(
    index: number,
    field: "packageId" | "amount",
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      packagePrices: current.packagePrices.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, [field]: value } : entry,
      ),
    }));
  }

  function addPackagePrice() {
    setForm((current) => ({
      ...current,
      packagePrices: [...current.packagePrices, { packageId: "", amount: "" }],
    }));
  }

  function removePackagePrice(index: number) {
    setForm((current) => ({
      ...current,
      packagePrices: current.packagePrices.filter(
        (_, entryIndex) => entryIndex !== index,
      ),
    }));
  }

  function toggleWeekday(weekday: PackagePriceRuleWeekday) {
    setForm((current) => ({
      ...current,
      weekdays: current.weekdays.includes(weekday)
        ? current.weekdays.filter((value) => value !== weekday)
        : [...current.weekdays, weekday],
    }));
  }

  function applyAdjustment() {
    const amount = adjustmentAmount.trim();
    if (!decimalInputPattern.test(amount)) {
      setAdjustmentError("Enter a valid non-negative adjustment amount.");
      return;
    }

    const selectedEntries = form.packagePrices.filter(
      (entry) => entry.packageId,
    );
    if (selectedEntries.length === 0) {
      setAdjustmentError(
        "Choose at least one package before applying an adjustment.",
      );
      return;
    }

    let invalidCalculation = false;
    const nextPackagePrices = form.packagePrices.map((entry) => {
      if (!entry.packageId) return entry;
      const selectedPackage = packages.find(
        (item) => item.id === entry.packageId,
      );
      const nextAmount = selectedPackage
        ? calculateAdjustedSeasonalPrice(
            selectedPackage.basePrice,
            adjustmentMode,
            amount,
            adjustmentDirection,
          )
        : null;
      if (!nextAmount) {
        invalidCalculation = true;
        return entry;
      }
      return { ...entry, amount: nextAmount };
    });

    if (invalidCalculation) {
      setAdjustmentError(
        "The adjustment would create an invalid seasonal price. Use a smaller amount.",
      );
      return;
    }

    setForm((current) => ({ ...current, packagePrices: nextPackagePrices }));
    setAdjustmentError(null);
  }

  function findOverlapConflicts(
    packageEntries: SeasonalPackageEntry[],
    selectedWeekdays: PackagePriceRuleWeekday[],
    currentEditor: "create" | SeasonalPricingGroup,
    ruleKind: PackagePriceRule["kind"],
    startDate: string,
    endDateExclusive: string,
  ): SeasonalOverlapConflict[] {
    const ignoredRuleIds = new Set(
      currentEditor === "create"
        ? []
        : currentEditor.rules.map((rule) => rule.id),
    );
    const rules = groups.flatMap((group) => group.rules);

    const overlaps = (rule: PackagePriceRule) =>
      (!rule.endDate || !startDate || startDate < rule.endDate) &&
      (!rule.startDate ||
        !endDateExclusive ||
        rule.startDate < endDateExclusive);

    return packageEntries.flatMap((entry): SeasonalOverlapConflict[] => {
      const matchingRules = rules.filter(
        (rule) =>
          rule.status === "ACTIVE" &&
          !ignoredRuleIds.has(rule.id) &&
          rule.packageId === entry.packageId &&
          rule.unit === compatibleUnit(entry.package) &&
          rule.kind === ruleKind &&
          overlaps(rule),
      );

      if (ruleKind === "DATE_RANGE")
        return matchingRules.map((rule) => ({
          packageId: entry.packageId,
          packageName: entry.package.name,
          ruleId: rule.id,
          ruleName: rule.name,
          weekday: null,
          existingAmount: rule.amount,
          existingStartDate: rule.startDate,
          existingEndDate: rule.endDate,
          proposedAmount: entry.amount,
        }));

      return selectedWeekdays.flatMap((weekday) =>
        matchingRules
          .filter((rule) => rule.dayOfWeek === weekday)
          .map((rule) => ({
            packageId: entry.packageId,
            packageName: entry.package.name,
            ruleId: rule.id,
            ruleName: rule.name,
            weekday,
            existingAmount: rule.amount,
            existingStartDate: rule.startDate,
            existingEndDate: rule.endDate,
            proposedAmount: entry.amount,
          })),
      );
    });
  }

  async function saveSeasonalPricing(
    payload: SeasonalSavePayload,
    conflictsToReplace: SeasonalOverlapConflict[] = [],
  ) {
    setSaving(true);
    setError(null);
    try {
      const replacementRules = new Map(
        conflictsToReplace.map((conflict) => [conflict.ruleId, conflict]),
      );
      for (const conflict of replacementRules.values()) {
        await updatePackagePriceRule(conflict.packageId, conflict.ruleId, {
          status: "INACTIVE",
          reason: "Replaced by confirmed seasonal pricing.",
        });
      }

      if (payload.editor === "create") {
        const created: Array<{ packageId: string; rule: PackagePriceRule }> =
          [];
        try {
          for (const entry of payload.packageEntries) {
            const weekdaysToCreate: Array<PackagePriceRuleWeekday | null> =
              payload.kind === "DATE_RANGE" ? [null] : form.weekdays;
            for (const weekday of weekdaysToCreate) {
              created.push({
                packageId: entry.package.id,
                rule: await createPackagePriceRule(entry.package.id, {
                  name: payload.name,
                  unit: compatibleUnit(entry.package),
                  amount: entry.amount,
                  kind: payload.kind,
                  startDate: form.startDate || null,
                  endDate: nullableExclusiveEndDate(form.endDate),
                  dayOfWeek: weekday,
                  status: "ACTIVE",
                }),
              });
            }
          }
        } catch (caught: unknown) {
          await Promise.allSettled(
            created.map(({ packageId, rule }) =>
              updatePackagePriceRule(packageId, rule.id, {
                status: "INACTIVE",
                reason:
                  "Seasonal pricing creation was rolled back after a failed rule.",
              }),
            ),
          );
          throw caught;
        }
        setNotice("Seasonal pricing added successfully.");
      } else {
        const entryByPackage = new Map(
          payload.packageEntries.map((entry) => [entry.package.id, entry]),
        );
        for (const packageGroup of payload.editor.packages) {
          if (entryByPackage.has(packageGroup.package.id)) continue;
          for (const rule of packageGroup.rules) {
            await updatePackagePriceRule(packageGroup.package.id, rule.id, {
              status: "INACTIVE",
              reason: "Removed from seasonal pricing management.",
            });
          }
        }
        if (form.status === "INACTIVE") {
          for (const rule of payload.editor.rules) {
            const entry = entryByPackage.get(rule.packageId);
            if (!entry) continue;
            await updatePackagePriceRule(entry.package.id, rule.id, {
              name: payload.name,
              unit: compatibleUnit(entry.package),
              amount: entry.amount,
              kind: payload.kind,
              startDate: form.startDate || null,
              endDate: nullableExclusiveEndDate(form.endDate),
              dayOfWeek: payload.kind === "DATE_RANGE" ? null : rule.dayOfWeek,
              status: "INACTIVE",
              reason: "Deactivated from seasonal pricing management.",
            });
          }
          setNotice("Seasonal pricing deactivated successfully.");
          setEditor(null);
          await loadData();
          return;
        }

        if (payload.kind === "DATE_RANGE") {
          for (const entry of payload.packageEntries) {
            const packageRules = payload.editor.rules.filter(
              (rule) => rule.packageId === entry.package.id,
            );
            const input = {
              name: payload.name,
              unit: compatibleUnit(entry.package),
              amount: entry.amount,
              kind: "DATE_RANGE" as const,
              startDate: form.startDate,
              endDate: nullableExclusiveEndDate(form.endDate),
              dayOfWeek: null,
              status: "ACTIVE" as const,
            };

            if (packageRules.length === 0) {
              await createPackagePriceRule(entry.package.id, input);
            } else {
              for (const rule of packageRules) {
                await updatePackagePriceRule(entry.package.id, rule.id, input);
              }
            }
          }
          setNotice("Seasonal pricing updated successfully.");
          setEditor(null);
          await loadData();
          return;
        }

        const selectedDays = new Set(form.weekdays);

        for (const entry of payload.packageEntries) {
          const packageRules = payload.editor.rules.filter(
            (rule) => rule.packageId === entry.package.id,
          );
          const existingByDay = new Map(
            packageRules
              .filter((rule) => rule.dayOfWeek)
              .map((rule) => [rule.dayOfWeek as PackagePriceRuleWeekday, rule]),
          );

          for (const rule of packageRules) {
            if (rule.dayOfWeek && !selectedDays.has(rule.dayOfWeek)) {
              await updatePackagePriceRule(entry.package.id, rule.id, {
                status: "INACTIVE",
                reason: "Removed from the seasonal pricing affected days.",
              });
            }
          }
          for (const weekday of form.weekdays) {
            const existing = existingByDay.get(weekday);
            const input = {
              name: payload.name,
              unit: compatibleUnit(entry.package),
              amount: entry.amount,
              kind: payload.kind,
              startDate: form.startDate || null,
              endDate: nullableExclusiveEndDate(form.endDate),
              dayOfWeek: weekday,
              status: form.status,
            };
            if (existing) {
              await updatePackagePriceRule(
                entry.package.id,
                existing.id,
                input,
              );
            } else {
              await createPackagePriceRule(entry.package.id, {
                ...input,
                status: "ACTIVE",
              });
            }
          }
        }
        setNotice("Seasonal pricing updated successfully.");
      }
      setEditor(null);
      await loadData();
    } catch (caught: unknown) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function confirmOverlapReplacement() {
    if (!overlapConfirmation) return;
    const pending = overlapConfirmation;
    setOverlapConfirmation(null);
    await saveSeasonalPricing(pending.payload, pending.conflicts);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = form.name.trim();
    const packagePrices = form.packagePrices.map((entry) => ({
      packageId: entry.packageId,
      amount: entry.amount.trim(),
    }));
    const selectedPackageIds = packagePrices.map((entry) => entry.packageId);

    if (!name || name.length > 150) {
      setError("Enter a seasonal pricing name with 1 to 150 characters.");
      return;
    }
    if (packagePrices.some((entry) => !entry.packageId)) {
      setError("Choose a package for every seasonal price.");
      return;
    }
    if (new Set(selectedPackageIds).size !== selectedPackageIds.length) {
      setError("Choose a different package for each seasonal price.");
      return;
    }
    if (
      packagePrices.some(
        (entry) =>
          !moneyPattern.test(entry.amount) || Number(entry.amount) <= 0,
      )
    ) {
      setError("Enter a positive seasonal price for every package.");
      return;
    }
    const hasInvalidDateRange =
      form.startDate && form.endDate && form.startDate > form.endDate;
    if (
      (form.kind === "DATE_RANGE" && (!form.startDate || !form.endDate)) ||
      hasInvalidDateRange
    ) {
      setError("Choose an end date on or after the start date.");
      return;
    }
    if (!editor) return;
    if (form.kind !== "DATE_RANGE" && form.weekdays.length === 0) {
      setError("Choose at least one affected day.");
      return;
    }
    const packageEntries = packagePrices.map((entry) => ({
      ...entry,
      package: packages.find((item) => item.id === entry.packageId),
    }));
    if (packageEntries.some((entry) => !entry.package)) {
      setError("One of the selected packages is no longer available.");
      return;
    }
    const payload: SeasonalSavePayload = {
      name,
      kind: form.kind,
      packageEntries: packageEntries as SeasonalPackageEntry[],
      editor,
    };
    const conflicts = findOverlapConflicts(
      payload.packageEntries,
      form.weekdays,
      editor,
      payload.kind,
      form.startDate,
      shiftIsoDate(form.endDate, 1),
    );
    if (conflicts.length > 0) {
      setOverlapConfirmation({ conflicts, payload });
      return;
    }
    await saveSeasonalPricing(payload);
  }

  const createAction = canUpdate && (
    <Button
      type="button"
      onClick={openCreate}
      disabled={loading || packages.length === 0}
    >
      Add seasonal pricing
    </Button>
  );
  return (
    <>
      {toolbarTarget ? (
        createPortal(createAction, toolbarTarget)
      ) : (
        <PackageSectionToolbar actions={createAction} />
      )}

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {error && !editor && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-destructive/20 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <Card>
        {loading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading seasonal pricing…
          </p>
        ) : groups.length === 0 ? (
          <EmptyState
            title="No seasonal pricing configured"
            description="Add a seasonal pricing rule to override the regular package price for selected dates and weekdays."
          />
        ) : (
          <div className="divide-y divide-border-soft">
            {groups.map((group) => (
              <article
                key={group.key}
                className="flex flex-wrap items-start justify-between gap-4 px-1 py-4 first:pt-1 last:pb-1"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{group.name}</h3>
                    <StatusBadge
                      tone={group.status === "ACTIVE" ? "success" : "neutral"}
                    >
                      {group.status === "ACTIVE" ? "Active" : "Inactive"}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-xs text-foreground-muted">
                    {scopeLabel(group)}
                  </p>
                </div>
                {canUpdate && (
                  <ActionButton
                    action="edit"
                    aria-label={`Edit ${group.name}`}
                    size="sm"
                    onClick={() => openEdit(group)}
                  >
                    Edit
                  </ActionButton>
                )}
              </article>
            ))}
          </div>
        )}
      </Card>

      {editor && (
        <Dialog
          title={
            editor === "create"
              ? "Add seasonal pricing"
              : "Edit seasonal pricing"
          }
          description={
            form.kind === "DATE_RANGE"
              ? "Choose the date range, package prices, and status for this all-days seasonal price."
              : "Choose the package, optional date window, affected weekdays, and the server-resolved seasonal price."
          }
          onClose={closeEditor}
          size="lg"
        >
          <form className="space-y-5" onSubmit={submit}>
            {error && error !== "Choose at least one affected day." && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Field label="Seasonal pricing name" required>
              <Input
                value={form.name}
                maxLength={150}
                placeholder="Peak season"
                required
                disabled={saving}
                onChange={(event) => setField("name", event.target.value)}
              />
            </Field>

            <Field label="Pricing rule type" required>
              <Select
                aria-label="Pricing rule type"
                value={form.kind}
                required
                disabled={saving || editor !== "create"}
                onChange={(event) => {
                  const kind = event.target.value as PackagePriceRule["kind"];
                  setForm((current) => ({
                    ...current,
                    kind,
                    weekdays: kind === "DATE_RANGE" ? [] : current.weekdays,
                  }));
                  setError(null);
                }}
              >
                <option value="WEEKDAY">Recurring weekday</option>
                <option value="DATE_RANGE">Date range</option>
              </Select>
              {editor !== "create" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  The rule type is fixed when editing an existing seasonal
                  price.
                </p>
              )}
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start date" required={form.kind === "DATE_RANGE"}>
                <Input
                  type="date"
                  value={form.startDate}
                  required={form.kind === "DATE_RANGE"}
                  disabled={saving}
                  onChange={(event) =>
                    setField("startDate", event.target.value)
                  }
                />
              </Field>
              <Field label="End date" required={form.kind === "DATE_RANGE"}>
                <Input
                  type="date"
                  value={form.endDate}
                  min={form.startDate || undefined}
                  required={form.kind === "DATE_RANGE"}
                  disabled={saving}
                  onChange={(event) => setField("endDate", event.target.value)}
                />
              </Field>
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">
              {form.kind === "DATE_RANGE"
                ? "Both the start and end dates are included."
                : "Dates are optional. Leave both blank for a recurring rule with no end date."}
            </p>

            {form.kind === "DATE_RANGE" ? (
              <div className="rounded-xl border border-border-soft bg-surface p-4 text-sm">
                <p className="font-semibold">Applies to every day</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Date-range seasonal pricing applies to every day between the
                  selected start and end dates.
                </p>
              </div>
            ) : (
              <fieldset
                disabled={saving}
                className={`rounded-xl border p-3 ${
                  error === "Choose at least one affected day."
                    ? "border-destructive bg-destructive/5"
                    : "border-border-soft"
                }`}
              >
                <legend className="mb-1.5 block text-[12.5px] font-semibold text-foreground-soft">
                  Affected days{" "}
                  <span
                    aria-hidden="true"
                    className="ml-[3px] text-destructive"
                  >
                    *
                  </span>
                </legend>
                <p className="mb-3 text-xs text-muted-foreground">
                  Select the days that receive this seasonal price.
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {weekdays.map((weekday) => {
                    const checked = form.weekdays.includes(weekday);
                    return (
                      <label
                        key={weekday}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-border-soft bg-background px-3 py-2.5 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWeekday(weekday)}
                          className="size-4 accent-primary"
                        />
                        {weekdayLabels[weekday]}
                      </label>
                    );
                  })}
                </div>
                {error === "Choose at least one affected day." && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
                  >
                    Choose at least one affected day before saving.
                  </p>
                )}
              </fieldset>
            )}

            <section className="rounded-xl border border-border-soft bg-surface p-3 sm:p-4">
              <div>
                <h3 className="text-sm font-semibold">
                  Quick Price Adjustment
                </h3>
                <p
                  id="seasonal-adjustment-help"
                  className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground"
                >
                  Uses each package&apos;s original regular price. Applying an
                  adjustment only fills the package price fields; the final Save
                  action persists seasonal pricing.
                </p>
              </div>
              <div className="mt-3 flex flex-col flex-wrap gap-3 lg:flex-row lg:flex-nowrap lg:items-end">
                <div className="min-w-0 lg:w-40 lg:shrink-0">
                  <Field label="Adjustment direction" required>
                    <Select
                      aria-label="Adjustment direction"
                      className="h-10"
                      disabled={saving}
                      value={adjustmentDirection}
                      onChange={(event) => {
                        setAdjustmentDirection(
                          event.target.value as QuickAdjustmentDirection,
                        );
                        setAdjustmentError(null);
                      }}
                    >
                      <option value="increase">Increase</option>
                      <option value="decrease">Decrease</option>
                    </Select>
                  </Field>
                </div>
                <div className="min-w-0 lg:w-40 lg:shrink-0">
                  <Field label="Adjustment type" required>
                    <Select
                      aria-label="Adjustment type"
                      className="h-10"
                      disabled={saving}
                      value={adjustmentMode}
                      onChange={(event) => {
                        setAdjustmentMode(
                          event.target.value as QuickAdjustmentMode,
                        );
                        setAdjustmentError(null);
                      }}
                    >
                      <option value="flat">Flat (₱)</option>
                      <option value="percentage">Percentage (%)</option>
                    </Select>
                  </Field>
                </div>
                <div className="min-w-0 lg:w-48 lg:shrink-0">
                  <Field
                    label={
                      adjustmentMode === "flat"
                        ? `${adjustmentDirection === "increase" ? "Increase" : "Decrease"} amount (₱)`
                        : `${adjustmentDirection === "increase" ? "Increase" : "Decrease"} percentage (%)`
                    }
                  >
                    <Input
                      className="h-10"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={adjustmentAmount}
                      placeholder={
                        adjustmentMode === "flat" ? "e.g. 25.00" : "e.g. 10"
                      }
                      aria-describedby="seasonal-adjustment-help"
                      onChange={(event) => {
                        setAdjustmentAmount(
                          sanitizeMoneyInput(event.target.value),
                        );
                        setAdjustmentError(null);
                      }}
                    />
                  </Field>
                </div>
                <Button
                  className="h-10 shrink-0"
                  type="button"
                  variant="secondary"
                  onClick={applyAdjustment}
                  disabled={saving || !adjustmentAmount.trim()}
                >
                  Apply
                </Button>
              </div>
              {adjustmentError && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {adjustmentError}
                </p>
              )}
            </section>

            <section className="space-y-3 rounded-xl border border-border-soft bg-background p-4">
              <div>
                <h3 className="text-sm font-semibold">Package prices</h3>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Add one seasonal price for each package that should use this
                  date range.
                </p>
              </div>
              {form.packagePrices.map((entry, index) => {
                const selectedPackage = packages.find(
                  (item) => item.id === entry.packageId,
                );
                return (
                  <div
                    key={`seasonal-package-${index}`}
                    className="space-y-3 rounded-lg border border-border-soft bg-surface p-3"
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label={`Package ${index + 1}`} required>
                        <Select
                          value={entry.packageId}
                          aria-label={`Package ${index + 1}`}
                          required
                          disabled={saving}
                          onChange={(event) =>
                            setPackagePrice(
                              index,
                              "packageId",
                              event.target.value,
                            )
                          }
                        >
                          <option value="">Choose a package</option>
                          {packageOptions.map(({ item, label }) => (
                            <option
                              key={item.id}
                              value={item.id}
                              disabled={form.packagePrices.some(
                                (other, otherIndex) =>
                                  otherIndex !== index &&
                                  other.packageId === item.id,
                              )}
                            >
                              {label}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="New seasonal price" required>
                        <Input
                          value={entry.amount}
                          aria-label="New seasonal price"
                          inputMode="decimal"
                          pattern={moneyPattern.source}
                          placeholder="0.00"
                          required
                          disabled={saving}
                          onChange={(event) =>
                            setPackagePrice(
                              index,
                              "amount",
                              sanitizeMoneyInput(event.target.value),
                            )
                          }
                        />
                      </Field>
                    </div>
                    {selectedPackage && (
                      <div className="grid gap-3 rounded-lg border border-border-soft bg-background px-3 py-2.5 text-sm sm:grid-cols-3">
                        <div>
                          <span className="text-xs text-muted-foreground">
                            Original price
                          </span>
                          <p className="font-semibold tabular-nums">
                            {formatMoney(selectedPackage.basePrice)}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">
                            Pricing unit
                          </span>
                          <p className="font-semibold">
                            {unitLabel(compatibleUnit(selectedPackage))}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">
                            Seasonal price
                          </span>
                          <p className="font-semibold tabular-nums">
                            {entry.amount ? formatMoney(entry.amount) : "—"}
                          </p>
                        </div>
                      </div>
                    )}
                    {form.packagePrices.length > 1 && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removePackagePrice(index)}
                          disabled={saving}
                        >
                          Remove package
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {editor && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={addPackagePrice}
                  disabled={
                    saving || packages.length <= form.packagePrices.length
                  }
                >
                  Add another package
                </Button>
              )}
            </section>

            {editor !== "create" && (
              <>
                <Field label="Status" required>
                  <Select
                    value={form.status}
                    disabled={saving}
                    onChange={(event) =>
                      setField(
                        "status",
                        event.target.value as PackagePriceRuleStatus,
                      )
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </Select>
                </Field>
              </>
            )}

            <div className="flex justify-end gap-2 border-t border-border-soft pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditor(null)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                {editor === "create" ? "Add seasonal pricing" : "Save changes"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {overlapConfirmation && (
        <Dialog
          title="Confirm seasonal price replacement"
          description="The current backend does not allow overlapping active rules."
          onClose={() => setOverlapConfirmation(null)}
          size="md"
        >
          <div className="space-y-4">
            <p className="text-sm leading-6 text-foreground-muted">
              One or more selected packages already have seasonal pricing for
              overlapping dates. Continue to deactivate the existing rules and
              save the proposed prices using the existing supported operations?
            </p>
            <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-border-soft bg-background p-3">
              {overlapConfirmation.conflicts.map((conflict) => (
                <div
                  key={conflict.ruleId}
                  className="rounded-lg border border-border-soft bg-surface p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {conflict.packageName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {conflict.weekday
                        ? weekdayLabels[conflict.weekday]
                        : "All days"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {conflict.ruleName} · {conflict.existingStartDate ?? "Open"}{" "}
                    to{" "}
                    {conflict.existingEndDate
                      ? shiftIsoDate(conflict.existingEndDate, -1)
                      : "Open"}
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div>
                      <span className="text-xs text-muted-foreground">
                        Existing price
                      </span>
                      <p className="font-semibold tabular-nums">
                        {formatMoney(conflict.existingAmount)}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">
                        Proposed price
                      </span>
                      <p className="font-semibold tabular-nums">
                        {formatMoney(conflict.proposedAmount)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 border-t border-border-soft pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setOverlapConfirmation(null)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => void confirmOverlapReplacement()}
                loading={saving}
              >
                Replace and continue
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
