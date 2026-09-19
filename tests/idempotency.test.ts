import { describe, expect, it } from "vitest";
import { getIdempotencyAttempt } from "@/lib/api/idempotency";
describe("rental retry idempotency", () => {
  it("retains the key only for an identical payload and intent", () => {
    const first = getIdempotencyAttempt(null, "return:v1");
    expect(getIdempotencyAttempt(first, "return:v1")).toBe(first);
    expect(getIdempotencyAttempt(first, "return:v2").key).not.toBe(first.key);
  });
});
