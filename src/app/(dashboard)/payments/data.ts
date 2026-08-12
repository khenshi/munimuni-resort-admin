export const revenueData = [
  { month: "Mar", revenue: 142000 },
  { month: "Apr", revenue: 198000 },
  { month: "May", revenue: 231000 },
  { month: "Jun", revenue: 312000 },
  { month: "Jul", revenue: 274000 },
  { month: "Aug", revenue: 284500 },
];

export const breakdownData = [
  { name: "Accommodation", value: 198400 },
  { name: "Extras", value: 54200 },
  { name: "Equipment Rentals", value: 31900 },
];

export const paymentMethodData = [
  { name: "GCash", value: 142200 },
  { name: "Cash", value: 89400 },
  { name: "BPI", value: 52900 },
];

export const COLORS = [
  "var(--color-foreground)",
  "var(--color-primary)",
  "var(--color-neutral-400)",
];

export const paymentList = [
  {
    id: "PAY-2024-1201",
    guest: "Maria Santos",
    bookingId: "BK-2024-0891",
    type: "Accommodation",
    amount: "₱12,400",
    method: "GCash",
    status: "Fully Paid",
    date: "Aug 3, 2024",
  },
  {
    id: "PAY-2024-1200",
    guest: "James Reyes",
    bookingId: "BK-2024-0890",
    type: "Mixed",
    amount: "₱8,000",
    method: "Cash",
    status: "Partially Paid",
    date: "Aug 3, 2024",
  },
  {
    id: "PAY-2024-1199",
    guest: "Anna Lim",
    bookingId: "BK-2024-0889",
    type: "Accommodation",
    amount: "₱9,600",
    method: "GCash",
    status: "Fully Paid",
    date: "Aug 3, 2024",
  },
  {
    id: "PAY-2024-1198",
    guest: "Sofia Mendoza",
    bookingId: "BK-2024-0887",
    type: "Mixed",
    amount: "₱21,000",
    method: "BPI",
    status: "Fully Paid",
    date: "Aug 1, 2024",
  },
  {
    id: "PAY-2024-1197",
    guest: "Ricardo Bautista",
    bookingId: "BK-2024-0886",
    type: "Accommodation",
    amount: "₱7,200",
    method: "Cash",
    status: "Fully Paid",
    date: "Aug 2, 2024",
  },
];

export const refundList = [
  {
    id: "REF-2024-0034",
    guest: "Elena Ramos",
    bookingId: "BK-2024-0880",
    type: "Accommodation",
    amount: "₱6,500",
    reason: "Booking cancellation",
    status: "Completed",
  },
  {
    id: "REF-2024-0033",
    guest: "Patrick Tan",
    bookingId: "BK-2024-0879",
    type: "Extras",
    amount: "₱900",
    reason: "Service not rendered",
    status: "Pending",
  },
];

export const outstandingBalances = [
  {
    guest: "James Reyes",
    bookingId: "BK-2024-0890",
    remaining: "₱6,000",
    dueDate: "Aug 7, 2024",
  },
  {
    guest: "Carlos Cruz",
    bookingId: "BK-2024-0888",
    remaining: "₱5,600",
    dueDate: "Aug 4, 2024",
  },
];
