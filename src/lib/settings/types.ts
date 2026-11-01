export interface ResortSettings {
  bookingChangeFee: string;
  bookingCancellationFee: string;
  bookingChangeCutoffDays: number;
  bookingCancellationCutoffDays: number;
  bookingChangePaymentWindowMinutes: number;
  reservationDownpaymentPercentage: number;
  checkoutHoldMinutes: number;
  rentalOpeningTime: string;
  rentalCutoffTime: string;
  overnightCheckInTime: string;
  overnightCheckOutTime: string;
  dayTourCheckInTime: string;
  dayTourCheckOutTime: string;
  dayTourDailyCapacity: number;
  updatedAt: string;
}

export interface UpdateResortSettingsInput {
  bookingChangeFee?: string;
  bookingCancellationFee?: string;
  bookingChangeCutoffDays?: number;
  bookingCancellationCutoffDays?: number;
  bookingChangePaymentWindowMinutes?: number;
  reservationDownpaymentPercentage?: number;
  checkoutHoldMinutes?: number;
  rentalOpeningTime?: string;
  rentalCutoffTime?: string;
  overnightCheckInTime?: string;
  overnightCheckOutTime?: string;
  dayTourCheckInTime?: string;
  dayTourCheckOutTime?: string;
  dayTourDailyCapacity?: number;
}
