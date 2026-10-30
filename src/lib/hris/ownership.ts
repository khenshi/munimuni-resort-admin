import type { StaffProfile } from "./types";

/** Ownership comes from the account link, never from a person's role or name. */
export function isOwnStaffProfile(
  profile: Pick<StaffProfile, "userId"> | undefined,
  actorId: string | undefined,
): boolean {
  return Boolean(actorId && profile?.userId === actorId);
}

export function isSelfReview(
  requestedBy: string,
  target: Pick<StaffProfile, "userId"> | undefined,
  actorId: string | undefined,
): boolean {
  return Boolean(
    actorId && (requestedBy === actorId || isOwnStaffProfile(target, actorId)),
  );
}
