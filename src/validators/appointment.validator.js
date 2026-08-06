const { z } = require('zod');
const { TIME_SLOTS, APPOINTMENT_STATUSES } = require('../constants');

const appointmentCreateSchema = z.object({
  customerName: z.string().trim().min(2, 'Name is required').max(120),
  phone: z.string().trim().regex(/^[+]?[\d\s-]{8,20}$/, 'Enter a valid phone number'),
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')).transform((value) => (value ? value.toLowerCase() : null)),
  selectedService: z.string().trim().min(2, 'Service is required').max(120),
  appointmentDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  appointmentTime: z.enum(TIME_SLOTS, {
    required_error: 'Select a valid time slot',
    invalid_type_error: 'Select a valid time slot',
  }),
  message: z.string().trim().max(2000).optional().or(z.literal('')).transform((value) => (value ? value : null)),
});

const appointmentUpdateSchema = z.object({
  customerName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().regex(/^[+]?[\d\s-]{8,20}$/).optional(),
  email: z.string().trim().email().optional().or(z.literal('')).transform((value) => (value === '' ? null : value?.toLowerCase())).optional(),
  selectedService: z.string().trim().min(2).max(120).optional(),
  appointmentDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  appointmentTime: z.enum(TIME_SLOTS).optional(),
  message: z.string().trim().max(2000).optional().or(z.literal('')).transform((value) => (value ? value : null)).optional(),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
  adminNotes: z.string().trim().max(5000).optional().or(z.literal('')).transform((value) => (value ? value : null)).optional(),
});

const appointmentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional().default(''),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
  service: z.string().trim().optional(),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  from: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  includeDeleted: z.coerce.boolean().default(false),
});

module.exports = {
  appointmentCreateSchema,
  appointmentUpdateSchema,
  appointmentQuerySchema,
};
