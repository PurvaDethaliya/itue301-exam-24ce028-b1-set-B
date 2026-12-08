const mongoose = require('mongoose');
const { ALLOWED_TIME_SLOTS, ALLOWED_VISIT_TYPES } = require('../utils/constants');

/**
 * Parses a date input (preferring YYYY-MM-DD) and normalizes it to midnight UTC.
 * Returns null if the date string is invalid or represents a non-existent calendar date.
 */
function parseMidnightUTCDate(rawDate) {
  if (!rawDate) return null;

  const str = String(rawDate).trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);

  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const utcDate = new Date(Date.UTC(year, month - 1, day));

    if (
      utcDate.getUTCFullYear() !== year ||
      utcDate.getUTCMonth() !== month - 1 ||
      utcDate.getUTCDate() !== day
    ) {
      return null;
    }
    return utcDate;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
}

/**
 * Validates POST /api/v1/appointments payload before any database query executes.
 */
function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body || {};

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid doctorId is required'
    });
  }

  const normalizedDate = parseMidnightUTCDate(date);
  if (!normalizedDate) {
    return res.status(400).json({
      success: false,
      message: 'A valid appointment date is required (YYYY-MM-DD)'
    });
  }

  const now = new Date();
  const todayUTC = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  if (normalizedDate.getTime() < todayUTC.getTime()) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past'
    });
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}`
    });
  }

  const resolvedVisitType = visitType === undefined ? 'in-person' : visitType;
  if (!ALLOWED_VISIT_TYPES.includes(resolvedVisitType)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid visitType. Allowed values: in-person, video'
    });
  }

  req.normalizedDate = normalizedDate;
  req.validatedVisitType = resolvedVisitType;
  return next();
}

module.exports = validateAppointment;
