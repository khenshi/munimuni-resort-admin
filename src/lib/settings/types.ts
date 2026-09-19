export interface ResortSettings {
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
  rentalOpeningTime?: string;
  rentalCutoffTime?: string;
  overnightCheckInTime?: string;
  overnightCheckOutTime?: string;
  dayTourCheckInTime?: string;
  dayTourCheckOutTime?: string;
  dayTourDailyCapacity?: number;
}
