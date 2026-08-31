export interface ResortSettings {
  dayTourDailyCapacity: number;
  reservationDepositPercentage: number;
  reservationPaymentWindowHours: number;
  updatedAt: string;
}

export interface UpdateResortSettingsInput {
  dayTourDailyCapacity?: number;
  reservationDepositPercentage?: number;
  reservationPaymentWindowHours?: number;
}
