export interface ApiValidationError {
  code: string;
  message: string;
  path: Array<string | number>;
}

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
  errors?: ApiValidationError[];
  blockers?: string[];
  code?: string;
  assignmentIds?: string[];
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;
  readonly requestId: string | null;

  constructor({
    status,
    message,
    body = null,
    requestId = null,
  }: {
    status: number;
    message: string;
    body?: ApiErrorBody | null;
    requestId?: string | null;
  }) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMessage(value: unknown): value is string | string[] {
  return (
    typeof value === "string" ||
    (Array.isArray(value) && value.every((item) => typeof item === "string"))
  );
}

function isValidationError(value: unknown): value is ApiValidationError {
  return (
    isRecord(value) &&
    typeof value.code === "string" &&
    typeof value.message === "string" &&
    Array.isArray(value.path) &&
    value.path.every(
      (segment) => typeof segment === "string" || typeof segment === "number",
    )
  );
}

export function parseApiErrorBody(value: unknown): ApiErrorBody | null {
  if (
    !isRecord(value) ||
    typeof value.statusCode !== "number" ||
    !isMessage(value.message)
  ) {
    return null;
  }

  const errors = Array.isArray(value.errors)
    ? value.errors.filter(isValidationError)
    : undefined;
  const blockers = Array.isArray(value.blockers)
    ? value.blockers.filter(
        (blocker): blocker is string => typeof blocker === "string",
      )
    : undefined;

  return {
    statusCode: value.statusCode,
    message: value.message,
    error: typeof value.error === "string" ? value.error : undefined,
    code: typeof value.code === "string" ? value.code : undefined,
    assignmentIds: Array.isArray(value.assignmentIds)
      ? value.assignmentIds.filter((id): id is string => typeof id === "string")
      : undefined,
    errors,
    blockers,
  };
}

export function getApiErrorMessage(
  body: ApiErrorBody | null,
  fallback: string,
): string {
  if (!body) return fallback;
  return Array.isArray(body.message) ? body.message.join(" ") : body.message;
}

export function getDefaultApiErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "The request contains invalid information.";
    case 401:
      return "Your session has expired. Please sign in again.";
    case 403:
      return "You do not have permission to perform this action.";
    case 404:
      return "The requested resource could not be found.";
    case 409:
      return "The resource changed or the requested action is no longer valid. Refresh and try again.";
    case 410:
      return "This operation has been retired and is no longer available.";
    case 429:
      return "Too many requests. Please wait before trying again.";
    case 503:
      return "The service is temporarily unavailable. Please try again later.";
    default:
      return "The request could not be completed.";
  }
}
