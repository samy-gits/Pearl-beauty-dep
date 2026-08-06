const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
const customParseFormat = require('dayjs/plugin/customParseFormat');

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

function buildScheduledAt({ date, time, timezoneName }) {
  const local = dayjs.tz(`${date} ${time}`, 'YYYY-MM-DD hh:mm A', timezoneName);
  if (!local.isValid()) {
    return { ok: false, error: 'Invalid date or time' };
  }
  return { ok: true, value: local.toDate(), local };
}

function isFutureSlot(localMoment) {
  return localMoment.isAfter(dayjs().tz(localMoment.$x?.$timezone || 'Asia/Kolkata').subtract(1, 'minute'));
}

function toDayStart(date, timezoneName) {
  return dayjs.tz(date, 'YYYY-MM-DD', timezoneName).startOf('day').toDate();
}

function formatAppointmentLocal(appointment, timezoneName) {
  const local = dayjs(appointment.scheduledAt).tz(timezoneName);
  return {
    date: local.format('YYYY-MM-DD'),
    time: local.format('hh:mm A'),
    dateTimeText: local.format('YYYY-MM-DD [at] hh:mm A'),
  };
}

module.exports = {
  dayjs,
  buildScheduledAt,
  isFutureSlot,
  toDayStart,
  formatAppointmentLocal,
};
