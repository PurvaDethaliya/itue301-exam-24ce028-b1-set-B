const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

const ALLOWED_VISIT_TYPES = ['in-person', 'video'];

const APPOINTMENT_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled'
];

// Active (non-cancelled) statuses used for atomic partial unique slot index
const ACTIVE_APPOINTMENT_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed'
];

// Forward-only status transition map for doctors
const NEXT_APPOINTMENT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed'
};

module.exports = {
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
  APPOINTMENT_STATUSES,
  ACTIVE_APPOINTMENT_STATUSES,
  NEXT_APPOINTMENT_STATUS
};
