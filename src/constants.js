const { z } = require('zod');

const APPOINTMENT_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];

const TIME_SLOTS = [
  '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
  '12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM',
  '05:00 PM', '06:00 PM', '06:30 PM', '07:00 PM',
];

const appointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);

module.exports = {
  APPOINTMENT_STATUSES,
  TIME_SLOTS,
  appointmentStatusSchema,
};
