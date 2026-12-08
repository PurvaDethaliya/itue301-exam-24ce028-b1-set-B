const mongoose = require('mongoose');
const {
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
  APPOINTMENT_STATUSES,
  ACTIVE_APPOINTMENT_STATUSES
} = require('../utils/constants');

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, 'Appointment number is required'],
      unique: true,
      trim: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient ID is required']
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor ID is required']
    },
    date: {
      type: Date,
      required: [true, 'Appointment date is required']
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: 'Invalid time slot'
      }
    },
    visitType: {
      type: String,
      enum: {
        values: ALLOWED_VISIT_TYPES,
        message: 'Visit type must be in-person or video'
      },
      default: 'in-person'
    },
    fee: {
      type: Number,
      required: [true, 'Fee is required'],
      min: [0, 'Fee cannot be negative']
    },
    status: {
      type: String,
      enum: {
        values: APPOINTMENT_STATUSES,
        message: 'Invalid appointment status'
      },
      default: 'booked'
    }
  },
  {
    timestamps: true
  }
);

// Atomic DB-level uniqueness for non-cancelled slots so concurrent bookings cannot double-book,
// while cancelled slots remain rebookable by another patient.
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_APPOINTMENT_STATUSES }
    }
  }
);

// Patient appointment history lookup (newest date first)
appointmentSchema.index({ patientId: 1, date: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
