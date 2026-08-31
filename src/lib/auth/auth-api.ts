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
  UpdateOwnProfileInput,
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
