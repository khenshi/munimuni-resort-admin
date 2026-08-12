"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface PayDialogProps {
  setShowPayModal: (value: boolean) => void;
}

export function PayDialog({ setShowPayModal }: PayDialogProps) {
  return (
    <Modal title="Record Payment" onClose={() => setShowPayModal(false)}>
      <FormRow label="Select Booking" required>
        <Input placeholder="Search booking ID or guest name..." />
      </FormRow>
      <div
        style={{
          background: "var(--bg)",
          borderRadius: 8,
          padding: "12px 16px",
          marginBottom: 16,
        }}
      >
        <p style={{ margin: "0 0 8px", fontWeight: 600, fontSize: 13.5 }}>
          Payment Breakdown
        </p>
        {[
          ["Accommodation", "₱6,000"],
          ["Extras (Breakfast Package)", "₱900"],
          ["Equipment Rental", "₱0"],
        ].map(([l, v]) => (
          <div
            key={l}
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 13,
              marginBottom: 4,
            }}
          >
            <span style={{ color: "#737373" }}>{l}</span>
            <span style={{ fontFamily: "var(--font-mono)" }}>{v}</span>
          </div>
        ))}
        <div
          style={{
            borderTop: "1px solid #e5e5e5",
            marginTop: 8,
            paddingTop: 8,
            display: "flex",
            justifyContent: "space-between",
            fontWeight: 700,
            fontSize: 14,
          }}
        >
          <span>Total Amount Due</span>
          <span style={{ fontFamily: "var(--font-mono)" }}>₱6,900</span>
        </div>
      </div>
      <FormRow label="Amount Paid" required>
        <Input placeholder="₱0.00" />
      </FormRow>
      <FormRow label="Payment Method" required>
        <Select
          options={["GCash", "BPI", "Cash", "Other"]}
          placeholder="Select method"
        />
      </FormRow>
      <FormRow label="Reference Number">
        <Input placeholder="e.g. GCash ref #" />
      </FormRow>
      <FormRow label="Payment Date" required>
        <Input type="date" />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Optional notes" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowPayModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowPayModal(false)}>Confirm Payment</Btn>
      </div>
    </Modal>
  );
}
