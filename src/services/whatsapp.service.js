const { env } = require('../config/env');

function buildOwnerWhatsAppMessage(appointment) {
  return [
    `*${env.BUSINESS_NAME}*`,
    '',
    `New appointment request`,
    `Ref: ${appointment.referenceCode}`,
    `Name: ${appointment.customerName}`,
    `Phone: ${appointment.phone}`,
    appointment.email ? `Email: ${appointment.email}` : null,
    `Service: ${appointment.selectedService}`,
    `Date: ${appointment.appointmentDate.toISOString().slice(0, 10)}`,
    `Time: ${appointment.appointmentTime}`,
    appointment.message ? `Message: ${appointment.message}` : null,
  ].filter(Boolean).join('\n');
}

function buildCustomerWhatsAppMessage(appointment) {
  return [
    `Hi ${appointment.customerName},`,
    '',
    `Your booking request is received.`,
    `Reference: ${appointment.referenceCode}`,
    `Service: ${appointment.selectedService}`,
    `Date: ${appointment.appointmentDate.toISOString().slice(0, 10)}`,
    `Time: ${appointment.appointmentTime}`,
    '',
    `Thanks,`,
    env.BUSINESS_NAME,
  ].join('\n');
}

async function sendWhatsAppMessage({ to, body }) {
  if (!to || env.WHATSAPP_PROVIDER === 'none') {
    console.log('[whatsapp] Skipping send:', { to, provider: env.WHATSAPP_PROVIDER });
    return { skipped: true, reason: 'WhatsApp provider not configured' };
  }

  if (env.WHATSAPP_PROVIDER === 'twilio') {
    const payload = new URLSearchParams();
    payload.set('To', to);
    payload.set('From', env.TWILIO_WHATSAPP_FROM);
    payload.set('Body', body);

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: payload.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Twilio WhatsApp failed: ${errorText}`);
    }

    return { skipped: false };
  }

  if (env.WHATSAPP_PROVIDER === 'meta') {
    const response = await fetch(`https://graph.facebook.com/v19.0/${env.META_WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.META_WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to.replace(/^whatsapp:/, ''),
        type: 'text',
        text: { body },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Meta WhatsApp failed: ${errorText}`);
    }

    return { skipped: false };
  }

  throw new Error(`Unsupported WhatsApp provider: ${env.WHATSAPP_PROVIDER}`);
}

module.exports = {
  buildOwnerWhatsAppMessage,
  buildCustomerWhatsAppMessage,
  sendWhatsAppMessage,
};
