import { expect, it } from "vitest";
import {
  ApiRequestError,
  getValidationErrorMessage,
  getDefaultApiErrorMessage,
} from "@/lib/api";
it("keeps backend diagnostics internally and presents a concise message", () => {
  const body = {
    statusCode: 503,
    message: "The backend service is unavailable: Prisma connection failed",
  };
  const error = new ApiRequestError({
    status: 503,
    message: body.message,
    body,
    requestId: "request-1",
  });
  expect(error.message).toBe("Temporarily unavailable. Try again shortly.");
  expect(error.detail).toBe(body.message);
  expect(error.body).toBe(body);
  expect(error.requestId).toBe("request-1");
});
it("hides raw throttler exceptions from user-facing messages", () => {
  expect(
    new ApiRequestError({
      status: 429,
      message: "ThrottlerException: Too Many Requests",
    }).message,
  ).toBe("Too many requests. Please try again later.");
});
it("uses the unavailable fallback for gateway failures", () => {
  expect(
    new ApiRequestError({
      status: 502,
      message: "Temporarily unavailable. Try again shortly.",
    }).message,
  ).toBe("Temporarily unavailable. Try again shortly.");
});
it("preserves short business validation while hiding implementation details and lengthy errors", () => {
  expect(
    new ApiRequestError({
      status: 400,
      message: "This staff member already has a duty on that date.",
    }).message,
  ).toBe("This staff member already has a duty on that date.");
  for (const message of [
    "Invalid input: expected UUID, received string",
    "Prisma validation error in /api/backend/hris",
    "x".repeat(200),
  ]) {
    expect(new ApiRequestError({ status: 400, message }).message).toBe(
      "Check the highlighted fields.",
    );
  }
  expect(getDefaultApiErrorMessage(0)).not.toMatch(/backend|API|server/i);
});
it("formats required, length, enum and type errors without schema jargon", () => {
  const issue = (code: string, message: string) => ({
    code,
    message,
    path: ["name"],
  });
  expect(
    getValidationErrorMessage(
      issue("too_small", "Too small: expected string to have >=1 characters"),
    ),
  ).toBe("This field is required.");
  expect(
    getValidationErrorMessage(
      issue("too_big", "Too big: expected string to have <=150 characters"),
    ),
  ).toBe("Use no more than 150 characters.");
  expect(
    getValidationErrorMessage(
      issue("invalid_type", "Invalid input: expected number, received string"),
    ),
  ).toBe("Enter a valid value.");
  expect(
    getValidationErrorMessage(issue("invalid_value", "Invalid enum")),
  ).toBe("Choose a valid option.");
});
