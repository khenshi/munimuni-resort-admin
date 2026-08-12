### /bookings

 Skeleton areas based on the project specification:

 - Reservations
 - Accommodation rates
 - Add-ons
 - Cancellations
 - Walk-in reservation updates

 No booking table or calendar entries until real data
 exists.

 ### /front-desk

 - Arrivals and check-ins
 - Departures and check-outs
 - Walk-in registration
 - Guest profiles
 - Waivers
 - Feedback
 - Balance settlement

 ### /equipment

 - Rental log
 - Availability
 - Returns
 - Deposits
 - Damage reports
 - Maintenance state

 ### /payments or /administration

 - Payment verification
 - Cash, GCash, and bank-transfer records
 - Revenue reports
 - Occupancy reports
 - Data exports
 - Guest-feedback analysis

 RBAC and staff-account administration may also live
 here, though this boundary should be agreed on before
 implementation.

 ### /housekeeping

 - Task queue
 - Assignments
 - Room readiness
 - Maintenance reports

 Be careful not to equate future housekeeping readiness
 with the backend’s current AccommodationStatus.

 ### /inventory

 - Consumables
 - Room assets
 - Withdrawals and movements
 - Expiration tracking
 - Reconciliation
 - Low-stock and expiration alerts

 ### /hris

 - Staff profiles
 - Shifts
 - Attendance
 - Leave
 - Payroll
 - Account access