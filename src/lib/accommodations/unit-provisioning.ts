const MAX_UNIT_CODE_PREFIX_LENGTH = 46;

export interface GeneratedUnitPreview {
  code: string;
  name: string;
}

export function suggestUnitCodePrefix(name: string): string {
  const suggested = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_UNIT_CODE_PREFIX_LENGTH)
    .replace(/-+$/g, "");
  return suggested || "UNIT";
}

export function buildGeneratedUnitPreview({
  name,
  codePrefix,
  startSequence,
  count,
  limit = 3,
}: {
  name: string;
  codePrefix: string;
  startSequence: number;
  count: number;
  limit?: number;
}): GeneratedUnitPreview[] {
  if (
    !name.trim() ||
    !codePrefix.trim() ||
    !Number.isInteger(startSequence) ||
    startSequence < 1 ||
    !Number.isInteger(count) ||
    count < 1 ||
    limit < 1
  ) {
    return [];
  }
  return Array.from({ length: Math.min(count, limit) }, (_, index) => {
    const sequence = startSequence + index;
    return {
      code: `${codePrefix.trim().toUpperCase()}-${String(sequence).padStart(2, "0")}`,
      name: `${name.trim()} ${sequence}`,
    };
  });
}
