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
  shortages?: unknown;
  conflicts?: unknown;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;
  readonly requestId: string | null;
  readonly detail: string;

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
    super(userMessage(status, message));
    this.detail = message;
    this.name = "ApiRequestError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

function userMessage(status: number, message: string): string {
  const text = message.trim().replace(/\s+/g, " ");
  if (status === 429) return getDefaultApiErrorMessage(status);
  if (status === 0 || status >= 500) return getDefaultApiErrorMessage(status);
  if (
    !text ||
    text.length > 160 ||
    /\b(backend|api|uuid|prisma|sql|schema|contract|zod|stack trace|expected.+received)\b|https?:\/\/|\/api\//i.test(
      text,
    )
  )
    return getDefaultApiErrorMessage(status);
  if (/^(bad request|validation failed|validation error)$/i.test(text))
    return "Check the highlighted fields.";
  return text;
}

export function getValidationErrorMessage(issue: ApiValidationError): string {
  const text = issue.message.trim();
  if (
    !/^(invalid|expected|too (small|big))\b/i.test(text) &&
    userMessage(400, text) === text
  )
    return text;
  if (issue.code === "invalid_type") return "Enter a valid value.";
  if (issue.code === "invalid_value" || issue.code === "invalid_enum_value")
    return "Choose a valid option.";
  if (issue.code === "invalid_format" || issue.code === "invalid_string")
    return "Check the format.";
  const min = text.match(/>=\s*(\d+)\s*characters/);
  if (min)
    return Number(min[1]) === 1
      ? "This field is required."
      : `Use at least ${min[1]} characters.`;
  const max = text.match(/<=\s*(\d+)\s*characters/);
  if (max) return `Use no more than ${max[1]} characters.`;
  return userMessage(400, text);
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
    shortages: value.shortages,
    conflicts: value.conflicts,
    errors,
    blockers,
  };
}

export function getApiErrorMessage(
  body: ApiErrorBody | null,
  fallback: string,
): string {
  if (!body) return fallback;
  return Array.isArray(body.message)
    ? body.message[0] || fallback
    : body.message;
}

export function getDefaultApiErrorMessage(status: number): string {
  switch (status) {
    case 0:
      return "Connection lost. Check your connection and try again.";
    case 400:
      return "Check the highlighted fields.";
    case 401:
      return "Your session expired. Sign in again.";
    case 403:
      return "You do not have permission for this action.";
    case 404:
      return "This record is no longer available.";
    case 409:
      return "This record changed. Refresh and try again.";
    case 410:
      return "This action is no longer available.";
    case 429:
      return "Too many requests. Please try again later.";
    case 502:
      return "Temporarily unavailable. Try again shortly.";
    case 503:
      return "Temporarily unavailable. Try again shortly.";
    default:
      return "Something went wrong. Try again.";
  }
}
