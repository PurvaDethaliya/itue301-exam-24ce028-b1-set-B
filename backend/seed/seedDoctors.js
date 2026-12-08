require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Doctor = require('../models/Doctor');
const User = require('../models/User');

const SEED_DOCTORS = [
  {
    name: 'Dr. Ananya Sharma',
    specialization: 'Cardiology',
    consultationFee: 1200,
    isAvailable: true
  },
  {
    name: 'Dr. Rohan Mehta',
    specialization: 'Dermatology',
    consultationFee: 800,
    isAvailable: true
  },
  {
    name: 'Dr. Kavita Nair',
    specialization: 'General Medicine',
    consultationFee: 500,
    isAvailable: true
  },
  {
    name: 'Dr. Vikram Joshi',
    specialization: 'Orthopedics',
    consultationFee: 1500,
    isAvailable: false
  }
];

async function seedDatabase() {
  await connectDB();

  let insertedDoctors = 0;
  let existingDoctors = 0;

  for (const doc of SEED_DOCTORS) {
    const result = await Doctor.updateOne(
      { name: doc.name, specialization: doc.specialization },
      { $setOnInsert: doc },
      { upsert: true }
    );
    if (result.upsertedCount > 0) {
      insertedDoctors += 1;
    } else {
      existingDoctors += 1;
    }
  }

  // Idempotently seed a clinic doctor login account for testing doctor-only routes
  const doctorEmail = 'doctor@medislot.com';
  const existingDoctorUser = await User.findOne({ email: doctorEmail });
  if (!existingDoctorUser) {
    const hashedPassword = await bcrypt.hash('Doctor@123', 10);
    await User.create({
      name: 'Dr. Ananya Sharma',
      email: doctorEmail,
      password: hashedPassword,
      phone: '9876543210',
      role: 'doctor'
    });
    console.log('[SEED] Created doctor account: doctor@medislot.com');
  } else {
    console.log('[SEED] Doctor account already exists: doctor@medislot.com');
  }

  console.log(
    `[SEED] Doctors complete — inserted: ${insertedDoctors}, already present: ${existingDoctors}`
  );
  await mongoose.disconnect();
}

seedDatabase().catch(async (err) => {
  console.error('[SEED] Failed:', err.message);
  try {
    await mongoose.disconnect();
  } catch (_) {
    // ignore disconnect errors
  }
  process.exit(1);
});
