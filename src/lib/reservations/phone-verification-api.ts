import { ApiRequestError, apiRequest } from "@/lib/api";

export interface PhoneVerificationChallenge {
  verificationId: string;
  expiresAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected phone verification response.",
  });
}

export async function requestPhoneVerification(
  phone: string,
): Promise<PhoneVerificationChallenge> {
  const response = await apiRequest<unknown>(
    "/reservations/phone-verification/request",
    {
      method: "POST",
      body: JSON.stringify({ phone }),
    },
  );
  if (
    !isRecord(response) ||
    typeof response.verificationId !== "string" ||
    typeof response.expiresAt !== "string"
  ) {
    invalidResponse();
  }
  return {
    verificationId: response.verificationId as string,
    expiresAt: response.expiresAt as string,
  };
}

export async function verifyPhoneVerification(
  verificationId: string,
  code: string,
): Promise<void> {
  const response = await apiRequest<unknown>(
    "/reservations/phone-verification/verify",
    {
      method: "POST",
      body: JSON.stringify({ verificationId, code }),
    },
  );
  if (!isRecord(response) || response.verified !== true) invalidResponse();
}
