import { describe, expect, it } from "vitest";
import { getErrorMessage } from
  "@/app/(dashboard)/accommodations/components/accommodation-units-view";
import { ApiRequestError } from "@/lib/api";

describe("accommodation unit error messages", () => {
  it("preserves the backend reason for reassignment conflicts", () => {
    const error = new ApiRequestError({
      status: 409,
      message:
        "This unit cannot be reassigned because it is used by a confirmed booking.",
    });

    expect(getErrorMessage(error)).toBe(error.message);
  });
});
