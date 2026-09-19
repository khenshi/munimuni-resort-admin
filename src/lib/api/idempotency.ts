export interface IdempotencyAttempt {
  fingerprint: string;
  key: string;
}

/**
 * Reuses a key only while the serialized request and actor intent are identical.
 * Callers should include every mutable request field in the fingerprint.
 */
export function getIdempotencyAttempt(
  current: IdempotencyAttempt | null,
  fingerprint: string,
): IdempotencyAttempt {
  if (current?.fingerprint === fingerprint) return current;

  return {
    fingerprint,
    key: crypto.randomUUID(),
  };
}
