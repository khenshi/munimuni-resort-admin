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

  return {
    statusCode: value.statusCode,
    message: value.message,
    error: typeof value.error === "string" ? value.error : undefined,
    errors,
  };
}

export function getApiErrorMessage(
  body: ApiErrorBody | null,
  fallback: string,
): string {
  if (!body) return fallback;
  return Array.isArray(body.message) ? body.message.join(" ") : body.message;
}
