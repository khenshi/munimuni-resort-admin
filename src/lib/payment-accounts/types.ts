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
