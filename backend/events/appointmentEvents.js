const EventEmitter = require('events');

class AppointmentEventEmitter extends EventEmitter {}

// Shared singleton emitter used across controllers and listeners
const appointmentEvents = new AppointmentEventEmitter();

module.exports = appointmentEvents;
