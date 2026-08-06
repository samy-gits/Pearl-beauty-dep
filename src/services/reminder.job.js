const { env } = require('../config/env');
const { prisma } = require('../config/prisma');
const { getReminderCandidates, serializeAppointment } = require('./appointment.service');
const { buildReminderEmail, sendEmail } = require('./email.service');
const { buildCustomerWhatsAppMessage, sendWhatsAppMessage } = require('./whatsapp.service');

async function runReminderJob() {
  if (!env.ENABLE_REMINDERS) {
    return { skipped: true, reason: 'Reminder jobs disabled' };
  }

  const reminders = await getReminderCandidates();
  const results = [];

  for (const appointment of reminders) {
    const item = serializeAppointment(appointment);

    try {
      if (item.email) {
        const payload = buildReminderEmail(item);
        await sendEmail({
          to: item.email,
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
        });
      }

      if (env.OWNER_WHATSAPP_NUMBER) {
        await sendWhatsAppMessage({
          to: item.phone.startsWith('whatsapp:') ? item.phone : env.OWNER_WHATSAPP_NUMBER,
          body: buildCustomerWhatsAppMessage(item),
        });
      }

      await prisma.appointment.update({
        where: { id: appointment.id },
        data: {
          reminderSentAt: new Date(),
        },
      });

      results.push({ id: appointment.id, status: 'sent' });
    } catch (error) {
      console.error(`Reminder failed for ${appointment.id}:`, error.message);
      results.push({ id: appointment.id, status: 'failed', error: error.message });
    }
  }

  return {
    skipped: false,
    count: results.length,
    results,
  };
}

module.exports = { runReminderJob };
