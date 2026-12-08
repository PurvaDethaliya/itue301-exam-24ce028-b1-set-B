const crypto = require('crypto');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const appointmentEvents = require('../events/appointmentEvents');
const { NEXT_APPOINTMENT_STATUS } = require('../utils/constants');

/**
 * Resolves the authenticated doctor's Doctor document ID from req.user.id.
 * Never trusts any doctorId supplied by the client.
 */
async function resolveAuthenticatedDoctorId(req) {
  const userRecord = await User.findById(req.user.id).select('role doctorId');
  if (!userRecord || userRecord.role !== 'doctor' || !userRecord.doctorId) {
    return null;
  }
  return userRecord.doctorId;
}

/**
 * Generates a unique MediSlot appointment number (e.g. MS1733660000123482).
 */
function generateAppointmentNo() {
  const randomDigits = crypto.randomInt(100, 1000);
  return `MS${Date.now()}${randomDigits}`;
}

/**
 * POST /api/v1/appointments
 * Patient-only endpoint to book an appointment.
 */
async function bookAppointment(req, res, next) {
  try {
    const { doctorId, timeSlot } = req.body;
    const normalizedDate = req.normalizedDate;
    const visitType = req.validatedVisitType;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(400).json({
        success: false,
        message: 'Doctor does not exist'
      });
    }

    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor is currently unavailable'
      });
    }

    // Explicit clash check; concurrent races are also guarded atomically by the
    // partial unique index on { doctorId, date, timeSlot } for active statuses.
    const existingClash = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: 'cancelled' }
    });

    if (existingClash) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor and date.'
      });
    }

    // Always compute payable fee on the server, ignoring any client-supplied fee
    const fee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId: doctor._id,
      date: normalizedDate,
      timeSlot,
      visitType,
      fee,
      status: 'booked'
    });

    await appointment.populate('doctorId', 'name specialization');

    // Fire-and-forget event emission so HTTP 201 returns immediately
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: normalizedDate.toISOString().slice(0, 10),
      timeSlot: appointment.timeSlot
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully',
      appointmentNo: appointment.appointmentNo,
      appointment
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/appointments/my
 * Patient-only endpoint returning only the logged-in patient's appointments, newest date first.
 */
async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/appointments
 * Doctor-only endpoint returning only appointments belonging to the authenticated doctor.
 */
async function getClinicAppointments(req, res, next) {
  try {
    const authenticatedDoctorId = await resolveAuthenticatedDoctorId(req);
    if (!authenticatedDoctorId) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: authenticated user is not linked to a doctor profile'
      });
    }

    const appointments = await Appointment.find({ doctorId: authenticatedDoctorId })
      .sort({ date: -1, timeSlot: 1, createdAt: -1 })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Appointment owner only. Cancels only when current status is 'booked'.
 */
async function cancelAppointment(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID'
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you are not authorized to cancel this appointment'
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only booked appointments can be cancelled'
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully',
      appointment
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/appointments/:id/status
 * Doctor-only endpoint verifying appointment ownership and enforcing forward-only transitions:
 * booked -> checked-in -> in-consultation -> completed
 */
async function updateAppointmentStatus(req, res, next) {
  try {
    const authenticatedDoctorId = await resolveAuthenticatedDoctorId(req);
    if (!authenticatedDoctorId) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: authenticated user is not linked to a doctor profile'
      });
    }

    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID'
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    if (appointment.doctorId.toString() !== authenticatedDoctorId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only update appointments assigned to you'
      });
    }

    const expectedNextStatus = NEXT_APPOINTMENT_STATUS[appointment.status];
    if (!expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Cannot advance status from '${appointment.status}'`
      });
    }

    const requestedStatus = req.body && req.body.status;
    if (requestedStatus !== undefined && requestedStatus !== expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${requestedStatus}'. Expected '${expectedNextStatus}'.`
      });
    }

    appointment.status = expectedNextStatus;
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');
    await appointment.populate('patientId', 'name email phone');

    return res.status(200).json({
      success: true,
      message: `Appointment moved to '${expectedNextStatus}'`,
      appointment
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/appointments/booked-slots?doctorId=...&date=YYYY-MM-DD
 * Authenticated helper returning already-booked time slots (without patient PII)
 * so the booking form can disable unavailable slots client-side.
 */
async function getBookedSlots(req, res, next) {
  try {
    const { doctorId, date } = req.query || {};
    if (!doctorId || !mongoose.isValidObjectId(doctorId) || !date) {
      return res.status(400).json({
        success: false,
        message: 'Valid doctorId and date query parameters are required'
      });
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date).trim());
    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Date must be in YYYY-MM-DD format'
      });
    }

    const normalizedDate = new Date(
      Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    );

    const activeBookings = await Appointment.find({
      doctorId,
      date: normalizedDate,
      status: { $ne: 'cancelled' }
    })
      .select('timeSlot -_id')
      .lean();

    return res.status(200).json({
      success: true,
      bookedSlots: activeBookings.map((b) => b.timeSlot)
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  bookAppointment,
  getMyAppointments,
  getClinicAppointments,
  getBookedSlots,
  cancelAppointment,
  updateAppointmentStatus
};
