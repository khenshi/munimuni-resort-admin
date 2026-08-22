import {
  ApiRequestError,
  apiRequest,
  clearAccessToken,
  setAccessToken,
} from "@/lib/api";
import type {
  AuthResponse,
  ChangePasswordInput,
  LoginCredentials,
} from "./types";

let refreshPromise: Promise<AuthResponse | null> | null = null;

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

  const { user } = value;
  const valid =
    typeof value.accessToken === "string" &&
    value.tokenType === "Bearer" &&
    typeof value.expiresIn === "number" &&
    typeof user.id === "string" &&
    typeof user.email === "string" &&
    typeof user.firstName === "string" &&
    typeof user.lastName === "string" &&
    typeof user.role === "string" &&
    Array.isArray(user.permissions) &&
    user.permissions.every((permission) => typeof permission === "string") &&
    typeof user.mustChangePassword === "boolean";

  if (!valid) {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected authentication response.",
    });
  }

  return value as unknown as AuthResponse;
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
    refreshPromise = apiRequest<unknown>("/auth/refresh", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
    })
      .then(applyAuthResponse)
      .catch((error: unknown) => {
        clearAccessToken();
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
    clearAccessToken();
  }
}

export async function changePassword(
  input: ChangePasswordInput,
): Promise<void> {
  await apiRequest<unknown>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(input),
  });

  clearAccessToken();
}
