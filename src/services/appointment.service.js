const crypto = require('crypto');
const { Prisma } = require('@prisma/client');
const { prisma } = require('../config/prisma');
const { env } = require('../config/env');
const { HttpError } = require('../utils/httpError');
const { buildScheduledAt, dayjs, formatAppointmentLocal } = require('../utils/date');
const { cleanText } = require('../utils/sanitize');
const { APPOINTMENT_STATUSES } = require('../constants');

function generateReferenceCode() {
  return `PBH-${crypto.randomInt(100000, 999999)}`;
}

function buildAppointmentWhere(query) {
  const where = {
    deletedAt: query.includeDeleted ? undefined : null,
  };

  if (query.status) where.status = query.status;
  if (query.service) where.selectedService = { contains: query.service, mode: 'insensitive' };
  if (query.search) {
    where.OR = [
      { customerName: { contains: query.search, mode: 'insensitive' } },
      { phone: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
      { selectedService: { contains: query.search, mode: 'insensitive' } },
      { referenceCode: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  if (query.date) {
    const start = dayjs.tz(query.date, 'YYYY-MM-DD', env.BUSINESS_TIMEZONE).startOf('day').toDate();
    const end = dayjs(start).add(1, 'day').toDate();
    where.scheduledAt = { gte: start, lt: end };
  }
  if (query.from || query.to) {
    where.scheduledAt = {};
    if (query.from) {
      where.scheduledAt.gte = dayjs.tz(query.from, 'YYYY-MM-DD', env.BUSINESS_TIMEZONE).startOf('day').toDate();
    }
    if (query.to) {
      where.scheduledAt.lt = dayjs.tz(query.to, 'YYYY-MM-DD', env.BUSINESS_TIMEZONE).add(1, 'day').startOf('day').toDate();
    }
  }

  return where;
}

function serializeAppointment(appointment) {
  const local = formatAppointmentLocal(appointment, env.BUSINESS_TIMEZONE);
  return {
    ...appointment,
    appointmentDate: local.date,
    appointmentTime: local.time,
    localDateTime: local.dateTimeText,
    deletedAt: appointment.deletedAt ? appointment.deletedAt.toISOString() : null,
    createdAt: appointment.createdAt.toISOString(),
    updatedAt: appointment.updatedAt.toISOString(),
    cancelledAt: appointment.cancelledAt ? appointment.cancelledAt.toISOString() : null,
    completedAt: appointment.completedAt ? appointment.completedAt.toISOString() : null,
    whatsappSentAt: appointment.whatsappSentAt ? appointment.whatsappSentAt.toISOString() : null,
    confirmationSentAt: appointment.confirmationSentAt ? appointment.confirmationSentAt.toISOString() : null,
    reminderSentAt: appointment.reminderSentAt ? appointment.reminderSentAt.toISOString() : null,
  };
}

async function createAppointment(data) {
  const scheduled = buildScheduledAt({
    date: data.appointmentDate,
    time: data.appointmentTime,
    timezoneName: env.BUSINESS_TIMEZONE,
  });

  if (!scheduled.ok) {
    throw new HttpError(400, scheduled.error);
  }

  if (scheduled.local.isBefore(dayjs().tz(env.BUSINESS_TIMEZONE).subtract(1, 'minute'))) {
    throw new HttpError(400, 'Appointment date and time must be in the future');
  }

  const referenceCode = generateReferenceCode();

  const appointmentData = {
    referenceCode,
    customerName: cleanText(data.customerName, { maxLength: 120 }),
    phone: cleanText(data.phone, { maxLength: 20 }),
    email: data.email || null,
    selectedService: cleanText(data.selectedService, { maxLength: 120 }),
    appointmentDate: scheduled.value,
    appointmentTime: data.appointmentTime,
    scheduledAt: scheduled.value,
    message: data.message ? cleanText(data.message, { maxLength: 2000 }) : null,
    status: 'PENDING',
  };

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      const existing = await tx.appointment.findFirst({
        where: {
          scheduledAt: appointmentData.scheduledAt,
          deletedAt: null,
          status: { in: ['PENDING', 'CONFIRMED'] },
        },
      });

      if (existing) {
        throw new HttpError(409, 'That time slot is already booked');
      }

      return tx.appointment.create({ data: appointmentData });
    });

    return appointment;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'That time slot is already booked');
    }
    throw error;
  }
}

async function listAppointments(query) {
  const where = buildAppointmentWhere(query);
  const [total, items] = await prisma.$transaction([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    items: items.map(serializeAppointment),
    meta: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

async function getAppointmentById(id) {
  const appointment = await prisma.appointment.findFirst({
    where: { id, deletedAt: null },
  });

  if (!appointment) {
    throw new HttpError(404, 'Appointment not found');
  }

  return serializeAppointment(appointment);
}

async function updateAppointment(id, data) {
  const existing = await prisma.appointment.findFirst({ where: { id } });
  if (!existing) throw new HttpError(404, 'Appointment not found');

  const updateData = {
    updatedAt: new Date(),
  };

  if (data.customerName !== undefined) updateData.customerName = cleanText(data.customerName, { maxLength: 120 });
  if (data.phone !== undefined) updateData.phone = cleanText(data.phone, { maxLength: 20 });
  if (data.email !== undefined) updateData.email = data.email || null;
  if (data.selectedService !== undefined) updateData.selectedService = cleanText(data.selectedService, { maxLength: 120 });
  if (data.message !== undefined) updateData.message = data.message ? cleanText(data.message, { maxLength: 2000 }) : null;
  if (data.adminNotes !== undefined) updateData.adminNotes = data.adminNotes ? cleanText(data.adminNotes, { maxLength: 5000 }) : null;

  if (data.appointmentDate !== undefined || data.appointmentTime !== undefined) {
    const dateValue = data.appointmentDate || existing.appointmentDate.toISOString().slice(0, 10);
    const timeValue = data.appointmentTime || existing.appointmentTime;
    const scheduled = buildScheduledAt({
      date: dateValue,
      time: timeValue,
      timezoneName: env.BUSINESS_TIMEZONE,
    });
    if (!scheduled.ok) throw new HttpError(400, scheduled.error);
    if (scheduled.local.isBefore(dayjs().tz(env.BUSINESS_TIMEZONE).subtract(1, 'minute'))) {
      throw new HttpError(400, 'Appointment date and time must be in the future');
    }
    updateData.appointmentDate = scheduled.value;
    updateData.appointmentTime = timeValue;
    updateData.scheduledAt = scheduled.value;
  }

  if (data.status !== undefined) {
    updateData.status = data.status;

    if (data.status === 'CANCELLED') {
      updateData.cancelledAt = new Date();
      updateData.completedAt = null;
    } else if (data.status === 'COMPLETED') {
      updateData.completedAt = new Date();
    } else {
      updateData.cancelledAt = null;
      updateData.completedAt = null;
    }
  }

  const appointment = await prisma.appointment.update({
    where: { id },
    data: updateData,
  });

  return serializeAppointment(appointment);
}

async function deleteAppointment(id) {
  const existing = await prisma.appointment.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new HttpError(404, 'Appointment not found');

  const appointment = await prisma.appointment.update({
    where: { id },
    data: {
      status: 'CANCELLED',
      cancelledAt: new Date(),
      deletedAt: new Date(),
    },
  });

  return serializeAppointment(appointment);
}

async function getDashboardStats() {
  const [total, pending, confirmed, cancelled, completed, todayUpcoming, recent] = await prisma.$transaction([
    prisma.appointment.count({ where: { deletedAt: null } }),
    prisma.appointment.count({ where: { deletedAt: null, status: 'PENDING' } }),
    prisma.appointment.count({ where: { deletedAt: null, status: 'CONFIRMED' } }),
    prisma.appointment.count({ where: { deletedAt: null, status: 'CANCELLED' } }),
    prisma.appointment.count({ where: { deletedAt: null, status: 'COMPLETED' } }),
    prisma.appointment.count({
      where: {
        deletedAt: null,
        status: { in: ['PENDING', 'CONFIRMED'] },
        scheduledAt: {
          gte: dayjs().tz(env.BUSINESS_TIMEZONE).startOf('day').toDate(),
          lt: dayjs().tz(env.BUSINESS_TIMEZONE).add(1, 'day').startOf('day').toDate(),
        },
      },
    }),
    prisma.appointment.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  return {
    stats: {
      total,
      pending,
      confirmed,
      cancelled,
      completed,
      todayUpcoming,
    },
    recentAppointments: recent.map(serializeAppointment),
  };
}

async function getReminderCandidates() {
  const start = dayjs().tz(env.BUSINESS_TIMEZONE).add(env.REMINDER_HOURS_BEFORE, 'hour').subtract(15, 'minute').toDate();
  const end = dayjs().tz(env.BUSINESS_TIMEZONE).add(env.REMINDER_HOURS_BEFORE, 'hour').add(15, 'minute').toDate();

  return prisma.appointment.findMany({
    where: {
      deletedAt: null,
      status: { in: ['PENDING', 'CONFIRMED'] },
      reminderSentAt: null,
      scheduledAt: { gte: start, lt: end },
    },
  });
}

module.exports = {
  createAppointment,
  listAppointments,
  getAppointmentById,
  updateAppointment,
  deleteAppointment,
  getDashboardStats,
  getReminderCandidates,
  serializeAppointment,
  buildAppointmentWhere,
};
