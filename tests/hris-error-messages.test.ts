import { describe, expect, it } from "vitest";
import { ApiRequestError } from "@/lib/api";
import {
  hrisErrorMessage,
  hrisFieldErrors,
  isHrisConcurrencyConflict,
} from "@/lib/hris/error-messages";

describe("Team error messages", () => {
  it("explains why another correction cannot be submitted while one is pending", () => {
    const error = new ApiRequestError({
      status: 409,
      message: "Attendance already has a pending correction",
    });
    expect(
      hrisErrorMessage(error, "Could not save.", "attendance record"),
    ).toBe(
      "A correction request for this attendance is already awaiting review. Wait for it to be approved or rejected before submitting another.",
    );
  });

  it("explains that reopening an outdated correction will not make it approvable", () => {
    const error = new ApiRequestError({
      status: 409,
      message: "Stale revision; reload the record",
    });
    expect(
      hrisErrorMessage(
        error,
        "Could not review.",
        "attendance correction review",
      ),
    ).toBe(
      "Attendance was updated after this correction was requested, so this request can no longer be approved. Check the latest attendance details. Reject this outdated request before submitting a new correction if changes are still needed.",
    );
    expect(hrisErrorMessage(error, "Could not save.", "roster")).toBe(
      "Someone updated this record while you were editing it. Refresh the latest details before saving again.",
    );
  });

  it("explains when a correction has already been reviewed", () => {
    const error = new ApiRequestError({
      status: 409,
      message: "Request has already been decided",
    });
    expect(
      hrisErrorMessage(
        error,
        "Could not review.",
        "attendance correction review",
      ),
    ).toBe(
      "This request has already been reviewed. Refresh the list to see its current status.",
    );
  });

  it.each([
    [
      "You cannot approve or reject your own request",
      "You cannot approve or reject a request you submitted or one for your own attendance or leave. Ask another authorized reviewer to review it.",
    ],
    [
      "Managers cannot record their own attendance",
      "You cannot record your own attendance. Ask another authorized staff member to record it.",
    ],
    [
      "Cannot request leave for another employee",
      "You can only request leave for yourself from this page.",
    ],
    [
      "Only superadmin can link a superadmin",
      "Only a superadmin can link a superadmin sign-in account.",
    ],
    [
      "Only superadmin can unlink a superadmin",
      "Only a superadmin can unlink a superadmin sign-in account.",
    ],
    [
      "Only superadmin can terminate a superadmin",
      "Only a superadmin can end another superadmin's employment.",
    ],
    [
      "Password change is required",
      "Change your password before continuing with this action.",
    ],
  ])("explains the permission denial: %s", (message, expected) => {
    expect(
      hrisErrorMessage(
        new ApiRequestError({ status: 403, message }),
        "Could not review.",
        "attendance correction",
      ),
    ).toBe(expected);
  });

  it("uses the specific denial in the response body and retains a support reference", () => {
    const error = new ApiRequestError({
      status: 403,
      message: "Forbidden",
      requestId: "review-123",
      body: {
        statusCode: 403,
        message: "You cannot approve or reject your own request",
      },
    });
    expect(
      hrisErrorMessage(error, "Could not review.", "attendance correction"),
    ).toBe(
      "You cannot approve or reject a request you submitted or one for your own attendance or leave. Ask another authorized reviewer to review it. If you contact support, share reference review-123.",
    );
  });

  it("does not expose unfamiliar technical permission errors", () => {
    const error = new ApiRequestError({
      status: 403,
      message: "SQL policy rejected HRIS API operation on schema staff",
    });
    expect(
      hrisErrorMessage(error, "Could not review.", "attendance correction"),
    ).toBe("You do not have permission to perform this team action.");
  });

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
