import type { Metadata } from "next";
import { PaymentRequestLookupView } from "./payment-request-lookup-view";

export const metadata: Metadata = {
  title: "Payment request status · Muni-Muni Beach Resort",
  description: "Look up a Muni-Muni booking payment request.",
};

export default function PaymentRequestPage() {
  return <PaymentRequestLookupView />;
}
