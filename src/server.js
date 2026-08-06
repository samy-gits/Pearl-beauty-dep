const app = require('./app');
const { env } = require('./config/env');
const { runReminderJob } = require('./services/reminder.job');
const cron = require('node-cron');

const server = app.listen(env.PORT, () => {
  console.log(`${env.APP_NAME} listening on port ${env.PORT}`);
});

if (env.ENABLE_REMINDERS) {
  cron.schedule(env.REMINDER_CRON, async () => {
    try {
      const result = await runReminderJob();
      if (!result.skipped) {
        console.log(`[reminders] processed ${result.count} appointment(s)`);
      }
    } catch (error) {
      console.error('[reminders] job failed:', error);
    }
  });
}

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
