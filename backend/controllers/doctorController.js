const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');
const { doctorCache, DOCTORS_CACHE_KEY } = require('../utils/cache');

/**
 * GET /api/v1/doctors
 * Public endpoint returning all doctors with fees.
 * Cached via node-cache (TTL 60s, key 'doctors:all') with X-Cache MISS/HIT headers.
 */
async function getDoctors(req, res, next) {
  try {
    const cachedDoctors = doctorCache.get(DOCTORS_CACHE_KEY);
    if (cachedDoctors) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        count: cachedDoctors.length,
        doctors: cachedDoctors
      });
    }

    const doctors = await Doctor.find({}).sort({ name: 1 }).lean();
    doctorCache.set(DOCTORS_CACHE_KEY, doctors, 60);
    res.set('X-Cache', 'MISS');

    return res.status(200).json({
      success: true,
      count: doctors.length,
      doctors
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/doctors/:id
 * Doctor-only endpoint to toggle or update doctor availability and invalidate doctors cache.
 */
async function toggleDoctorAvailability(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID'
      });
    }

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    if (req.body && typeof req.body.isAvailable === 'boolean') {
      doctor.isAvailable = req.body.isAvailable;
    } else {
      doctor.isAvailable = !doctor.isAvailable;
    }

    await doctor.save();
    doctorCache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: `Doctor availability updated to ${doctor.isAvailable}`,
      doctor
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDoctors,
  toggleDoctorAvailability
};
