import {
  ApiRequestError,
  apiRequest,
  clearAccessToken,
  setAccessToken,
} from "@/lib/api";
import type {
  AuthResponse,
  ChangePasswordInput,
  CurrentUser,
  LoginCredentials,
  PasswordResetTokenResponse,
  ResetPasswordInput,
  UpdateOwnProfileInput,
  VerifyPasswordResetOtpInput,
} from "./types";

let refreshPromise: Promise<AuthResponse | null> | null = null;
let authGeneration = 0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseAuthResponse(value: unknown): AuthResponse {
  if (!isRecord(value) || !isRecord(value.user)) {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected authentication response.",
    });
  }

  const user = parseCurrentUser(value.user);
  const valid =
    typeof value.accessToken === "string" &&
    value.tokenType === "Bearer" &&
    typeof value.expiresIn === "number";

  if (!valid) {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected authentication response.",
    });
  }

  return { ...value, user } as AuthResponse;
}

function parseCurrentUser(value: unknown): CurrentUser {
  if (!isRecord(value)) {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected staff profile response.",
    });
  }
  const valid =
    typeof value.id === "string" &&
    typeof value.email === "string" &&
    typeof value.firstName === "string" &&
    typeof value.lastName === "string" &&
    typeof value.role === "string" &&
    Array.isArray(value.permissions) &&
    value.permissions.every((permission) => typeof permission === "string") &&
    typeof value.mustChangePassword === "boolean";
  if (!valid) {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected staff profile response.",
    });
  }
  return value as unknown as CurrentUser;
}

function parsePasswordResetMessage(value: unknown): string {
  if (!isRecord(value) || typeof value.message !== "string") {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected password recovery response.",
    });
  }
  return value.message;
}

function parsePasswordResetToken(value: unknown): PasswordResetTokenResponse {
  const resetToken = isRecord(value) && value.resetToken;
  const expiresAt = isRecord(value) && value.expiresAt;
  if (
    !isRecord(value) ||
    typeof resetToken !== "string" ||
    !resetToken.trim() ||
    typeof expiresAt !== "string" ||
    !expiresAt.trim() ||
    !Number.isFinite(Date.parse(expiresAt))
  ) {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected password recovery response.",
    });
  }
  return {
    resetToken,
    expiresAt,
  };
}

function applyAuthResponse(value: unknown): AuthResponse {
  const response = parseAuthResponse(value);
  setAccessToken(response.accessToken);
  return response;
}

export async function login(
  credentials: LoginCredentials,
): Promise<AuthResponse> {
  const response = await apiRequest<unknown>("/auth/login", {
    method: "POST",
    authenticated: false,
    retryOnUnauthorized: false,
    body: JSON.stringify(credentials),
  });

  return applyAuthResponse(response);
}

export function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshPromise) {
    const generation = authGeneration;
    refreshPromise = apiRequest<unknown>("/auth/refresh", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
    })
      .then((value) => {
        if (generation !== authGeneration) return null;
        return applyAuthResponse(value);
      })
      .catch((error: unknown) => {
        invalidateAuthSession();
        if (error instanceof ApiRequestError && error.status === 401) {
          return null;
        }
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

export async function logout(): Promise<void> {
  try {
    await apiRequest<unknown>("/auth/logout", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
    });
  } finally {
    invalidateAuthSession();
  }
}

export async function changePassword(
  input: ChangePasswordInput,
): Promise<void> {
  await apiRequest<unknown>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(input),
  });

  invalidateAuthSession();
}

export async function updateOwnProfile(
  input: UpdateOwnProfileInput,
): Promise<CurrentUser> {
  return parseCurrentUser(
    await apiRequest<unknown>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function requestPasswordReset(email: string): Promise<string> {
  return parsePasswordResetMessage(
    await apiRequest<unknown>("/auth/forgot-password", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: JSON.stringify({ email }),
    }),
  );
}

export async function verifyPasswordResetOtp(
  input: VerifyPasswordResetOtpInput,
): Promise<PasswordResetTokenResponse> {
  return parsePasswordResetToken(
    await apiRequest<unknown>("/auth/verify-password-reset-otp", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: JSON.stringify(input),
    }),
  );
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await apiRequest<unknown>("/auth/reset-password", {
    method: "POST",
    authenticated: false,
    retryOnUnauthorized: false,
    body: JSON.stringify(input),
  });
  invalidateAuthSession();
}

export function invalidateAuthSession(): void {
  authGeneration += 1;
  clearAccessToken();
}
