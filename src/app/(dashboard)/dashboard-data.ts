export const ROUTE: Record<string, string> = {
  bookings: "/bookings",
  "front-desk": "/front-desk",
  payments: "/payments",
  inventory: "/inventory",
};

export const bookingTrendData = [
  { day: "Mon", bookings: 4 },
  { day: "Tue", bookings: 7 },
  { day: "Wed", bookings: 5 },
  { day: "Thu", bookings: 9 },
  { day: "Fri", bookings: 13 },
  { day: "Sat", bookings: 18 },
  { day: "Sun", bookings: 11 },
];

export const recentBookings = [
  ["BK-2024-0891", "Maria Santos", "Aug 3, 2024", "Fully Paid", "Cottage A-3"],
  [
    "BK-2024-0890",
    "James Reyes",
    "Aug 3, 2024",
    "Partially Paid",
    "Beach Villa 2",
  ],

  ["BK-2024-0889", "Anna Lim", "Aug 2, 2024", "Fully Paid", "Deluxe Room 5"],
  ["BK-2024-0888", "Carlos Cruz", "Aug 2, 2024", "Pending", "Glamping Tent 1"],
  ["BK-2024-0887", "Sofia Mendoza", "Aug 1, 2024", "Fully Paid", "Cottage A-1"],
];

export const lowStockItems = [
  ["Housekeeping", "Bed Linens (King)", "12", "20", "Low Stock"],
  ["F&B", "Mineral Water (Case)", "8", "15", "Low Stock"],
  ["Pool", "Chlorine Tablets", "3", "10", "Low Stock"],
  ["Toiletries", "Shampoo Sachets", "45", "100", "Low Stock"],
];

export const todaySchedule = [
  {
    time: "8:00 AM",
    guest: "James Reyes",
    booking: "BK-2024-0890",
    accommodation: "Beach Villa 2",
    activity: "Check-in",
    status: "Pending",
  },
  {
    time: "10:00 AM",
    guest: "The Cruz Family",
    booking: "BK-2024-0875",
    accommodation: "Cottage A-2",
    activity: "Check-out",
    status: "Pending",
  },
  {
    time: "11:00 AM",
    guest: "Anna Lim",
    booking: "BK-2024-0889",
    accommodation: "Deluxe Room 5",
    activity: "Check-in",
    status: "Completed",
  },
  {
    time: "2:00 PM",
    guest: "Day Tour Group",
    booking: "DT-2024-0214",
    accommodation: "Day Area",
    activity: "Day Tour Arrival",
    status: "Pending",
  },
  {
    time: "4:00 PM",
    guest: "Maria Santos",
    booking: "BK-2024-0891",
    accommodation: "Cottage A-3",
    activity: "Check-in",
    status: "Pending",
  },
];

export const accommodationStatus = [
  ["Cottage A-1", "Cottage", "Occupied", "Sofia Mendoza", "Aug 5"],
  ["Cottage A-2", "Cottage", "Cleaning", "—", "—"],
  ["Cottage A-3", "Cottage", "Reserved", "Maria Santos", "Aug 3 (today)"],
  ["Beach Villa 1", "Villa", "Available", "—", "—"],
  ["Beach Villa 2", "Villa", "Reserved", "James Reyes", "Aug 3 (today)"],
  ["Deluxe Room 5", "Room", "Occupied", "Anna Lim", "Aug 6"],
  ["Glamping Tent 1", "Tent", "Maintenance", "—", "—"],
  ["Deluxe Room 3", "Room", "Available", "—", "—"],
];
