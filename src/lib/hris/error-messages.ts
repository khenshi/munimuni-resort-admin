import { ApiRequestError, getValidationErrorMessage } from "@/lib/api";

export type HrisErrorContext =
  | "team configuration"
  | "staff profiles"
  | "staff profile"
  | "staff history"
  | "linked account"
  | "employment"
  | "roster"
  | "attendance records"
  | "attendance record"
  | "attendance correction"
  | "attendance correction review"
  | "leave requests"
  | "leave request"
  | "department managers";

type FriendlyError = {
  pattern: RegExp;
  message: string;
};

const friendlyErrors: FriendlyError[] = [
  {
    pattern: /attendance already has a pending correction/i,
    message:
      "A correction request for this attendance is already awaiting review. Wait for it to be approved or rejected before submitting another.",
  },
  {
    pattern: /you cannot approve or reject your own request/i,
    message:
      "You cannot approve or reject a request you submitted or one for your own attendance or leave. Ask another authorized reviewer to review it.",
  },
  {
    pattern: /managers cannot record their own attendance/i,
    message:
      "You cannot record your own attendance. Ask another authorized staff member to record it.",
  },
  {
    pattern: /cannot request leave for another employee/i,
    message: "You can only request leave for yourself from this page.",
  },
  {
    pattern: /only superadmin can link a superadmin/i,
    message: "Only a superadmin can link a superadmin sign-in account.",
  },
  {
    pattern: /only superadmin can unlink a superadmin/i,
    message: "Only a superadmin can unlink a superadmin sign-in account.",
  },
  {
    pattern: /only superadmin can terminate a superadmin/i,
    message: "Only a superadmin can end another superadmin's employment.",
  },
  {
    pattern: /password change is required/i,
    message: "Change your password before continuing with this action.",
  },
  {
    pattern: /duplicate or conflicting HRIS operation/i,
    message:
      "These details conflict with another team record. Check the information and try again.",
  },
  {
    pattern: /referenced HRIS record does not exist/i,
    message:
      "One of the selected team options is no longer available. Refresh the list and try again.",
  },
  {
    pattern: /HRIS record not found|staff profile not found|user not found/i,
    message:
      "This team record is no longer available. Refresh the list and try again.",
  },
  {
    pattern: /stale revision|reload the record/i,
    message:
      "Someone updated this record while you were editing it. Refresh the latest details before saving again.",
  },
  {
    pattern: /release current and future roster entries/i,
    message:
      "This staff member has current or future duties. Release those duties before changing the department.",
  },
  {
    pattern: /start date would invalidate published duties/i,
    message:
      "The new start date would affect existing published duties. Update the roster before changing the date.",
  },
  {
    pattern: /cannot link an ended employee/i,
    message:
      "An ended employee cannot be linked to a sign-in account. Rehire the employee first.",
  },
  {
    pattern: /employment end must be between start and today/i,
    message: "Choose an end date between the employee's start date and today.",
  },
  {
    pattern: /attendance after the end date must be reconciled/i,
    message:
      "Attendance after the end date must be resolved before ending employment.",
  },
  {
    pattern: /overlapping duty/i,
    message:
      "This staff member already has an overlapping shift. Choose a different time or staff member.",
  },
  {
    pattern: /duty overlaps approved leave/i,
    message:
      "This shift overlaps approved leave. Choose another date or staff member.",
  },
  {
    pattern: /duty date already belongs to another roster/i,
    message:
      "This date is already assigned in another roster. Refresh the roster before saving.",
  },
  {
    pattern: /duty is outside active employment/i,
    message:
      "This duty falls outside the staff member's active employment dates. Change the date or staff profile.",
  },
  {
    pattern: /inactive department/i,
    message:
      "This department is inactive. Refresh the roster and choose an active department.",
  },
  {
    pattern: /attendance-backed shifts require/i,
    message:
      "This shift has attendance recorded. Keep it as a shift and provide a correction reason before publishing.",
  },
  {
    pattern: /use the correction request workflow/i,
    message:
      "Attendance is already recorded. Use the correction request instead.",
  },
  {
    pattern: /attendance requires a published active shift/i,
    message: "Attendance can only be recorded for a published active shift.",
  },
  {
    pattern: /cannot record future attendance/i,
    message: "Attendance cannot be recorded for a future time.",
  },
  {
    pattern: /leave overlaps another pending or approved request/i,
    message:
      "This staff member already has leave covering part of these dates. Choose different dates.",
  },
  {
    pattern: /leave is outside active employment/i,
    message:
      "Leave must fall within the staff member's active employment dates.",
  },
  {
    pattern: /request has already been decided/i,
    message:
      "This request has already been reviewed. Refresh the list to see its current status.",
  },
  {
    pattern: /staff employment changed/i,
    message:
      "This staff member's employment details changed. Refresh the request before reviewing it.",
  },
  {
    pattern: /approved leave overlap/i,
    message:
      "This request overlaps another approved leave request. Refresh the list and review the dates.",
  },
  {
    pattern: /correct existing attendance to EXCUSED/i,
    message:
      "Attendance on an affected shift must be marked Excused before this leave can be approved.",
  },
  {
    pattern: /employees can withdraw pending requests only/i,
    message: "Only pending leave requests can be withdrawn.",
  },
  {
    pattern: /insufficient HRIS permissions|team access required/i,
    message: "You do not have permission to perform this team action.",
  },
  {
    pattern: /personnel administration requires HR or an administrator/i,
    message: "Only HR or an administrator can change personnel details.",
  },
];

function sourceText(error: ApiRequestError): string {
  const bodyMessage = error.body?.message;
  return [
    error.detail,
    error.message,
    ...(Array.isArray(bodyMessage) ? bodyMessage : [bodyMessage]),
  ]
    .filter((value): value is string => Boolean(value))
    .join(" ");
}

function withReference(error: ApiRequestError, message: string): string {
  return error.requestId
    ? `${message} If you contact support, share reference ${error.requestId}.`
    : message;
}

function conflictFallback(context: HrisErrorContext): string {
  switch (context) {
    case "staff profiles":
    case "staff profile":
    case "staff history":
    case "linked account":
    case "employment":
      return "This staff profile changed while you were working on it. Refresh the latest details before saving again.";
    case "roster":
      return "The roster changed while you were editing it. Refresh the latest roster before saving or publishing again.";
    case "attendance records":
    case "attendance record":
    case "attendance correction":
      return "Attendance could not be saved. Refresh the attendance list and check the latest details and pending correction requests before trying again.";
    case "attendance correction review":
      return "This correction could not be reviewed. Refresh the correction requests and attendance details to check their current status before trying again.";
    case "leave requests":
    case "leave request":
      return "This leave request changed while you were working on it. Refresh the list before trying again.";
    case "department managers":
    case "team configuration":
      return "This team setting changed while you were working on it. Refresh the current values before trying again.";
  }
}

function statusFallback(
  error: ApiRequestError,
  fallback: string,
  context: HrisErrorContext,
): string {
  switch (error.status) {
    case 400: {
      const message = error.message.trim();
      if (
        message &&
        !/^(bad request|check the highlighted fields|something went wrong)$/i.test(
          message,
        ) &&
        !/\b(HRIS|backend|api|uuid|prisma|sql|schema|contract|zod)\b/i.test(
          message,
        )
      )
        return message;
      return "Check the information entered and try again.";
    }
    case 401:
      return "Your session expired. Sign in again to continue.";
    case 403:
      return context === "staff history"
        ? "You do not have permission to view personnel history."
        : "You do not have permission to perform this team action.";
    case 404:
      return "This team record is no longer available. Refresh the list and try again.";
    case 409:
      return conflictFallback(context);
    case 429:
      return "Too many attempts were made. Wait a moment and try again.";
    case 0:
    case 500:
    case 502:
    case 503:
    case 504:
      return "Team data is temporarily unavailable. Check your connection and try again shortly.";
    default:
      return fallback;
  }
}

export function hrisErrorMessage(
  error: unknown,
  fallback: string,
  context: HrisErrorContext,
): string {
  if (!(error instanceof ApiRequestError)) return fallback;

  const source = sourceText(error);
  if (
    error.status === 409 &&
    context === "attendance correction review" &&
    /stale revision|reload the record/i.test(source)
  ) {
    return withReference(
      error,
      "Attendance was updated after this correction was requested, so this request can no longer be approved. Check the latest attendance details. Reject this outdated request before submitting a new correction if changes are still needed.",
    );
  }
  const match = friendlyErrors.find((item) => item.pattern.test(source));
  return withReference(
    error,
    match?.message ?? statusFallback(error, fallback, context),
  );
}

export function isHrisConcurrencyConflict(error: unknown): boolean {
  if (!(error instanceof ApiRequestError) || error.status !== 409) return false;
  return /stale revision|reload the record|changed|version|revision/i.test(
    sourceText(error),
  );
}

export function hrisFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return (error.body?.errors ?? []).reduce<Record<string, string>>(
    (result, issue) => {
      const field = [...issue.path]
        .reverse()
        .find((part): part is string => typeof part === "string");
      if (field && !result[field])
        result[field] = getValidationErrorMessage(issue);
      return result;
    },
    {},
  );
}
