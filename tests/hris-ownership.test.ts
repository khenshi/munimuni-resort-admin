import { expect, it } from "vitest";
import { isOwnStaffProfile, isSelfReview } from "@/lib/hris/ownership";

it("uses the account link to identify ownership", () => {
  expect(isOwnStaffProfile({ userId: "me" }, "me")).toBe(true);
  expect(isOwnStaffProfile({ userId: "other" }, "me")).toBe(false);
  expect(isOwnStaffProfile({ userId: null }, "me")).toBe(false);
  expect(isOwnStaffProfile(undefined, undefined)).toBe(false);
});

it("blocks review by the requester or the employee concerned", () => {
  expect(isSelfReview("me", { userId: "other" }, "me")).toBe(true);
  expect(isSelfReview("other", { userId: "me" }, "me")).toBe(true);
  expect(isSelfReview("other", { userId: "third" }, "me")).toBe(false);
});
