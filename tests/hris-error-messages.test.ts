import { describe, expect, it } from "vitest";
import { ApiRequestError } from "@/lib/api";
import {
  hrisErrorMessage,
  hrisFieldErrors,
  isHrisConcurrencyConflict,
} from "@/lib/hris/error-messages";

describe("Team error messages", () => {
  it("explains a roster business conflict in plain language", () => {
    const error = new ApiRequestError({
      status: 409,
      message: "Overlapping duty",
    });

    expect(
      hrisErrorMessage(error, "Roster could not be saved.", "roster"),
    ).toBe(
      "This staff member already has an overlapping shift. Choose a different time or staff member.",
    );
    expect(isHrisConcurrencyConflict(error)).toBe(false);
  });

  it("keeps a useful validation message and adds a support reference second", () => {
    const error = new ApiRequestError({
      status: 400,
      message: "Invalid leave range",
      requestId: "leave-123",
    });

    expect(
      hrisErrorMessage(
        error,
        "The leave request could not be submitted.",
        "leave request",
      ),
    ).toBe(
      "Invalid leave range If you contact support, share reference leave-123.",
    );
  });

  it("only marks a 409 as a stale-record conflict when its message supports that", () => {
    expect(
      isHrisConcurrencyConflict(
        new ApiRequestError({ status: 409, message: "Stale revision" }),
      ),
    ).toBe(true);
    expect(
      isHrisConcurrencyConflict(
        new ApiRequestError({
          status: 409,
          message: "Request has already been decided",
        }),
      ),
    ).toBe(false);
  });

  it("maps backend validation issues to safe field messages", () => {
    const error = new ApiRequestError({
      status: 400,
      message: "Validation failed",
      body: {
        statusCode: 400,
        message: "Validation failed",
        errors: [
          {
            code: "invalid_type",
            message: "Expected string, received null",
            path: ["from"],
          },
        ],
      },
    });

    expect(hrisFieldErrors(error)).toEqual({ from: "Enter a valid value." });
  });
});
