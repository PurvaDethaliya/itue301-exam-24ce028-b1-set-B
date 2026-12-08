const appointmentEvents = require('../events/appointmentEvents');

let listenerRegistered = false;

/**
 * Registers the appointment-booked listener once when the server starts.
 * Simulates an asynchronous 2-second SMS reminder without blocking HTTP responses
 * and catches any listener errors so the server process never crashes.
 */
function registerReminderListener() {
  if (listenerRegistered) {
    return;
  }
  listenerRegistered = true;

  appointmentEvents.on('appointment-booked', async (payload) => {
    try {
      const { appointmentNo, doctorName, date, timeSlot } = payload || {};
      console.log(
        `[REMINDER] start [${new Date().toISOString()}] Appointment ${appointmentNo} (${doctorName}, ${date} ${timeSlot})`
      );

      await new Promise((resolve) => setTimeout(resolve, 2000));

      console.log(
        `[REMINDER] done [${new Date().toISOString()}] Simulated SMS reminder dispatched for ${appointmentNo}`
      );
    } catch (err) {
      console.error(
        `[REMINDER] error [${new Date().toISOString()}] Failed to process reminder: ${err.message}`
      );
    }
  });

  appointmentEvents.on('error', (err) => {
    console.error(`[REMINDER] emitter error [${new Date().toISOString()}]: ${err.message}`);
  });
}

module.exports = registerReminderListener;
