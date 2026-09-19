import { getAccessToken } from "./auth-token";
import { API_PROXY_PATH } from "./config";
import {
  ApiRequestError,
  getDefaultApiErrorMessage,
  getApiErrorMessage,
  parseApiErrorBody,
} from "./errors";

export interface ApiRequestOptions extends RequestInit {
  authenticated?: boolean;
  retryOnUnauthorized?: boolean;
}

type UnauthorizedHandler = () => Promise<boolean>;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | null,
): void {
  unauthorizedHandler = handler;
}

function getRequestUrl(path: string): string {
  return `${API_PROXY_PATH}/${path.replace(/^\/+/, "")}`;
}

async function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type");
  if (!contentType?.includes("application/json")) return null;

  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  {
    authenticated = true,
    retryOnUnauthorized = true,
    ...init
  }: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getAccessToken();

  if (authenticated && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (
    init.body !== undefined &&
    init.body !== null &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(getRequestUrl(path), {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiRequestError({
      status: 0,
      message:
        "Unable to reach the server. Check the API connection and try again.",
    });
  }

  const body = await readJson(response);

  if (
    response.status === 401 &&
    authenticated &&
    retryOnUnauthorized &&
    unauthorizedHandler &&
    (await unauthorizedHandler())
  ) {
    return apiRequest<T>(path, {
      ...init,
      authenticated,
      retryOnUnauthorized: false,
    });
  }

  if (!response.ok) {
    const errorBody = parseApiErrorBody(body);
    throw new ApiRequestError({
      status: response.status,
      message: getApiErrorMessage(
        errorBody,
        getDefaultApiErrorMessage(response.status),
      ),
      body: errorBody,
      requestId: response.headers.get("x-request-id"),
    });
  }

  return body as T;
}
