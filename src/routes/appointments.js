const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  appointmentCreateSchema,
  appointmentUpdateSchema,
  appointmentQuerySchema,
} = require('../validators/appointment.validator');
const {
  createAppointment,
  listAppointments,
  getAppointmentById,
  updateAppointment,
  deleteAppointment,
  serializeAppointment,
} = require('../services/appointment.service');
const { env } = require('../config/env');
const { sendEmail, buildConfirmationEmail, buildCancellationEmail, buildReminderEmail } = require('../services/email.service');
const { buildOwnerWhatsAppMessage, buildCustomerWhatsAppMessage, sendWhatsAppMessage } = require('../services/whatsapp.service');
const { prisma } = require('../config/prisma');
const { HttpError } = require('../utils/httpError');

const router = express.Router();

router.post('/', validate(appointmentCreateSchema), asyncHandler(async (req, res) => {
  const appointment = await createAppointment(req.body);

  const ownerMessage = buildOwnerWhatsAppMessage(appointment);
  const customerMessage = buildCustomerWhatsAppMessage(appointment);

  let whatsappStatus = { owner: null, customerMessage };

  try {
    if (env.OWNER_WHATSAPP_NUMBER) {
      await sendWhatsAppMessage({
        to: env.OWNER_WHATSAPP_NUMBER,
        body: ownerMessage,
      });
      await prisma.appointment.update({
        where: { id: appointment.id },
        data: { whatsappSentAt: new Date() },
      });
      whatsappStatus.owner = 'sent';
    } else {
      whatsappStatus.owner = 'skipped';
    }
  } catch (error) {
    console.error('WhatsApp owner notification failed:', error.message);
    whatsappStatus.owner = 'failed';
  }

  if (appointment.email) {
    try {
      const emailPayload = buildConfirmationEmail(appointment);
      await sendEmail({
        to: appointment.email,
        subject: emailPayload.subject,
        html: emailPayload.html,
        text: emailPayload.text,
      });
      await prisma.appointment.update({
        where: { id: appointment.id },
        data: { confirmationSentAt: new Date() },
      });
    } catch (error) {
      console.error('Confirmation email failed:', error.message);
    }
  }

  const refreshed = await prisma.appointment.findUnique({
    where: { id: appointment.id },
  });

  return res.status(201).json({
    success: true,
    message: 'Appointment created successfully',
    data: {
      appointment: serializeAppointment(refreshed),
      customerWhatsAppMessage: customerMessage,
      ownerWhatsAppMessage: ownerMessage,
      bookingInstructions: [
        'Use the returned customerWhatsAppMessage if you want to open WhatsApp from the frontend.',
        'The backend already tried to notify the owner through the configured WhatsApp provider.',
      ],
    },
  });
}));

router.get('/', requireAdmin, validate(appointmentQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const result = await listAppointments(req.query);
  return res.json({
    success: true,
    data: result,
  });
}));

router.get('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const appointment = await getAppointmentById(req.params.id);
  return res.json({
    success: true,
    data: { appointment },
  });
}));

router.put('/:id', requireAdmin, validate(appointmentUpdateSchema), asyncHandler(async (req, res) => {
  const before = await prisma.appointment.findUnique({
    where: { id: req.params.id },
  });

  if (!before) {
    throw new HttpError(404, 'Appointment not found');
  }

  const appointment = await updateAppointment(req.params.id, req.body);

  if (appointment.email && before.status !== appointment.status) {
    if (appointment.status === 'CANCELLED') {
      const payload = buildCancellationEmail(appointment);
      await sendEmail({
        to: appointment.email,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      });
      await prisma.appointment.update({
        where: { id: req.params.id },
        data: { cancellationSentAt: new Date() },
      });
    }
  }

  return res.json({
    success: true,
    message: 'Appointment updated successfully',
    data: { appointment },
  });
}));

router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const before = await prisma.appointment.findUnique({
    where: { id: req.params.id },
  });

  const appointment = await deleteAppointment(req.params.id);

  if (before && before.email) {
    try {
      const payload = buildCancellationEmail(appointment);
      await sendEmail({
        to: before.email,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      });
    } catch (error) {
      console.error('Cancellation email failed:', error.message);
    }
  }

  return res.json({
    success: true,
    message: 'Appointment cancelled and archived successfully',
    data: { appointment },
  });
}));

module.exports = router;
