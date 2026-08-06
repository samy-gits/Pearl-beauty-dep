const nodemailer = require('nodemailer');
const { env } = require('../config/env');

function getTransport() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

async function sendEmail({ to, subject, html, text }) {
  if (!to) return { skipped: true, reason: 'Missing recipient' };

  const transport = getTransport();
  if (!transport) {
    console.log('[email] SMTP not configured. Skipping email:', { to, subject });
    return { skipped: true, reason: 'SMTP not configured' };
  }

  await transport.sendMail({
    from: env.SMTP_FROM_NAME
      ? `"${env.SMTP_FROM_NAME}" <${env.SMTP_FROM}>`
      : env.SMTP_FROM,
    to,
    subject,
    html,
    text,
  });

  return { skipped: false };
}

function buildConfirmationEmail(appointment) {
  return {
    subject: `Booking confirmed for ${appointment.selectedService}`,
    text: [
      `Hi ${appointment.customerName},`,
      '',
      `Your appointment request for ${appointment.selectedService} has been received.`,
      `Reference: ${appointment.referenceCode}`,
      `Date: ${appointment.appointmentDate.toISOString().slice(0, 10)}`,
      `Time: ${appointment.appointmentTime}`,
      `Status: ${appointment.status}`,
      '',
      `Thanks,`,
      env.BUSINESS_NAME,
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#222">
        <h2 style="margin:0 0 12px">Booking confirmed</h2>
        <p>Hi <strong>${appointment.customerName}</strong>,</p>
        <p>Your appointment request for <strong>${appointment.selectedService}</strong> is now <strong>${appointment.status.toLowerCase()}</strong>.</p>
        <ul>
          <li><strong>Reference:</strong> ${appointment.referenceCode}</li>
          <li><strong>Date:</strong> ${appointment.appointmentDate.toISOString().slice(0, 10)}</li>
          <li><strong>Time:</strong> ${appointment.appointmentTime}</li>
        </ul>
        <p>Thanks,<br/>${env.BUSINESS_NAME}</p>
      </div>
    `,
  };
}

function buildCancellationEmail(appointment) {
  return {
    subject: `Appointment cancelled: ${appointment.referenceCode}`,
    text: [
      `Hi ${appointment.customerName},`,
      '',
      `Your appointment for ${appointment.selectedService} has been cancelled.`,
      `Reference: ${appointment.referenceCode}`,
      `Date: ${appointment.appointmentDate.toISOString().slice(0, 10)}`,
      `Time: ${appointment.appointmentTime}`,
      '',
      `Thanks,`,
      env.BUSINESS_NAME,
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#222">
        <h2 style="margin:0 0 12px">Appointment cancelled</h2>
        <p>Hi <strong>${appointment.customerName}</strong>,</p>
        <p>Your appointment for <strong>${appointment.selectedService}</strong> has been cancelled.</p>
        <ul>
          <li><strong>Reference:</strong> ${appointment.referenceCode}</li>
          <li><strong>Date:</strong> ${appointment.appointmentDate.toISOString().slice(0, 10)}</li>
          <li><strong>Time:</strong> ${appointment.appointmentTime}</li>
        </ul>
        <p>Thanks,<br/>${env.BUSINESS_NAME}</p>
      </div>
    `,
  };
}

function buildReminderEmail(appointment) {
  return {
    subject: `Reminder: ${appointment.selectedService} tomorrow`,
    text: [
      `Hi ${appointment.customerName},`,
      '',
      `Reminder for your appointment at ${env.BUSINESS_NAME}.`,
      `Reference: ${appointment.referenceCode}`,
      `Date: ${appointment.appointmentDate.toISOString().slice(0, 10)}`,
      `Time: ${appointment.appointmentTime}`,
      '',
      `Thanks,`,
      env.BUSINESS_NAME,
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#222">
        <h2 style="margin:0 0 12px">Appointment reminder</h2>
        <p>Hi <strong>${appointment.customerName}</strong>,</p>
        <p>This is a reminder for your upcoming appointment at <strong>${env.BUSINESS_NAME}</strong>.</p>
        <ul>
          <li><strong>Reference:</strong> ${appointment.referenceCode}</li>
          <li><strong>Date:</strong> ${appointment.appointmentDate.toISOString().slice(0, 10)}</li>
          <li><strong>Time:</strong> ${appointment.appointmentTime}</li>
        </ul>
      </div>
    `,
  };
}

module.exports = {
  sendEmail,
  buildConfirmationEmail,
  buildCancellationEmail,
  buildReminderEmail,
};
