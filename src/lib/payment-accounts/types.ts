export interface ReceivingAccountSnapshot {
  institution: string;
  method: "BANK_TRANSFER" | "E_WALLET";
  accountName: string;
  accountNumber: string;
}

export interface ReceivingAccountDetails {
  receivingAccountId: string | null;
  receivingAccountSnapshot: ReceivingAccountSnapshot | null;
}

export interface PublicPaymentAccount extends ReceivingAccountSnapshot {
  id: string;
  instructions: string | null;
  position: number;
  qr: { url: string; width: number; height: number } | null;
}

export interface StaffPaymentAccount extends PublicPaymentAccount {
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePaymentAccountInput {
  institution: string;
  method: ReceivingAccountSnapshot["method"];
  accountName: string;
  accountNumber: string;
  instructions?: string | null;
  position?: number;
  isActive?: boolean;
}

export type UpdatePaymentAccountInput = Partial<CreatePaymentAccountInput>;
