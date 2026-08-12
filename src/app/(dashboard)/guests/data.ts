export const guestDirectory = [
  {
    id: "G-0391",
    name: "Maria Santos",
    contact: "+63 917 234 5678",
    email: "maria.santos@email.com",
    nationality: "Filipino",
    bookings: 4,
    status: "In-House",
  },
  {
    id: "G-0390",
    name: "James Reyes",
    contact: "+63 908 876 5432",
    email: "james.reyes@email.com",
    nationality: "Filipino",
    bookings: 2,
    status: "In-House",
  },
  {
    id: "G-0389",
    name: "Anna Lim",
    contact: "+63 922 456 7890",
    email: "anna.lim@email.com",
    nationality: "Filipino",
    bookings: 1,
    status: "In-House",
  },
  {
    id: "G-0388",
    name: "Carlos Cruz",
    contact: "+63 915 321 6547",
    email: "carlos.cruz@email.com",
    nationality: "Filipino",
    bookings: 3,
    status: "Upcoming",
  },
  {
    id: "G-0387",
    name: "David Kim",
    contact: "+82 10 1234 5678",
    email: "david.kim@email.com",
    nationality: "Korean",
    bookings: 1,
    status: "Checked Out",
  },
  {
    id: "G-0386",
    name: "Sarah Johnson",
    contact: "+1 555 234 5678",
    email: "s.johnson@email.com",
    nationality: "American",
    bookings: 2,
    status: "Checked Out",
  },
];

export const recentActivity = [
  {
    guest: "James Reyes",
    bookingId: "BK-2024-0890",
    activity: "Check-in",
    datetime: "Aug 3, 2024 · 8:23 AM",
  },
  {
    guest: "Anna Lim",
    bookingId: "BK-2024-0889",
    activity: "Check-in",
    datetime: "Aug 3, 2024 · 11:04 AM",
  },
  {
    guest: "The Cruz Family",
    bookingId: "BK-2024-0875",
    activity: "Check-out",
    datetime: "Aug 3, 2024 · 10:47 AM",
  },
  {
    guest: "Carlos Cruz",
    bookingId: "BK-2024-0888",
    activity: "New Booking",
    datetime: "Aug 2, 2024 · 3:15 PM",
  },
  {
    guest: "Patrick Tan",
    bookingId: "BK-2024-0884",
    activity: "New Booking",
    datetime: "Aug 1, 2024 · 9:00 AM",
  },
];

export const feedbackList = [
  {
    guest: "Maria Santos",
    bookingId: "BK-2024-0870",
    rating: 5,
    comments:
      "Exceptional service! The staff went above and beyond for our anniversary stay.",
    date: "Aug 2, 2024",
  },
  {
    guest: "James Reyes",
    bookingId: "BK-2024-0860",
    rating: 4,
    comments:
      "Beautiful property, very clean. Breakfast could have more variety.",
    date: "Jul 28, 2024",
  },
  {
    guest: "Sarah Johnson",
    bookingId: "BK-2024-0845",
    rating: 5,
    comments: "We loved every moment. Will definitely come back!",
    date: "Jul 20, 2024",
  },
  {
    guest: "David Kim",
    bookingId: "BK-2024-0832",
    rating: 3,
    comments: "Good location but AC was noisy at night.",
    date: "Jul 15, 2024",
  },
];

export const loyaltyGuests = [
  { name: "Maria Santos", visits: 4, nights: 14, totalSpent: "₱52,400" },
  { name: "Carlos Cruz", visits: 3, nights: 9, totalSpent: "₱34,200" },
  { name: "Sarah Johnson", visits: 2, nights: 6, totalSpent: "₱28,000" },
  { name: "James Reyes", visits: 2, nights: 8, totalSpent: "₱22,800" },
];

export const statsChart = [
  { label: "New Guests", value: 34 },
  { label: "Returning", value: 18 },
  { label: "Walk-ins", value: 7 },
  { label: "Online", value: 52 },
];
