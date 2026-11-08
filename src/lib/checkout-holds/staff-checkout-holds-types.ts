import type { CheckoutHold, StartCheckoutHoldInput } from "./types";
import type { LedgerPayment, PaymentMethod } from "@/lib/payments/types";
import type {
  PaymentSummary,
  StaffReservation,
} from "@/lib/reservations/types";

export type StaffCheckoutHold = CheckoutHold;
export type StartStaffCheckoutHoldInput = StartCheckoutHoldInput;

export interface CompleteStaffCheckoutHoldInput {
  reference: string;
  amount: string;
  method: PaymentMethod;
  paymentAccountId?: string;
  externalReference?: string | null;
  idempotencyKey: string;
  file?: File;
}

export interface StaffCheckoutHoldCompletion {
  reservation: StaffReservation;
  payment: {
    payment: LedgerPayment;
    paymentSummary: PaymentSummary;
  };
}
