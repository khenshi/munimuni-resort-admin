import type { CheckoutHold, StartCheckoutHoldInput } from "./types";
import type { LedgerPayment } from "@/lib/payments/types";
import type {
  PaymentSummary,
  StaffReservation,
} from "@/lib/reservations/types";

export type StaffCheckoutHold = CheckoutHold;
export type StartStaffCheckoutHoldInput = StartCheckoutHoldInput;

export interface CompleteStaffCheckoutHoldInput {
  reference: string;
  amount: string;
  paymentAccountId: string;
  externalReference: string;
  idempotencyKey: string;
  file: File;
}

export interface StaffCheckoutHoldCompletion {
  reservation: StaffReservation;
  payment: {
    payment: LedgerPayment;
    paymentSummary: PaymentSummary;
  };
}
