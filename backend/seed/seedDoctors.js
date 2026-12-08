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

  const doctorByName = new Map();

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
    const doctorRecord = await Doctor.findOne({
      name: doc.name,
      specialization: doc.specialization
    });
    if (doctorRecord) {
      doctorByName.set(doc.name, doctorRecord._id);
    }
  }

  // Idempotently seed clinic doctor login accounts linked to their Doctor profile
  const doctorAccounts = [
    {
      name: 'Dr. Ananya Sharma',
      email: 'doctor@medislot.com',
      phone: '9876543210'
    },
    {
      name: 'Dr. Rohan Mehta',
      email: 'rohan@medislot.com',
      phone: '9876543211'
    },
    {
      name: 'Dr. Kavita Nair',
      email: 'kavita@medislot.com',
      phone: '9876543212'
    },
    {
      name: 'Dr. Vikram Joshi',
      email: 'vikram@medislot.com',
      phone: '9876543213'
    }
  ];

  const hashedDoctorPassword = await bcrypt.hash('Doctor@123', 10);
  for (const acc of doctorAccounts) {
    const linkedDoctorId = doctorByName.get(acc.name) || null;
    const existingDoctorUser = await User.findOne({ email: acc.email });
    if (!existingDoctorUser) {
      await User.create({
        name: acc.name,
        email: acc.email,
        password: hashedDoctorPassword,
        phone: acc.phone,
        role: 'doctor',
        doctorId: linkedDoctorId
      });
      console.log(`[SEED] Created doctor account: ${acc.email}`);
    } else {
      if (!existingDoctorUser.doctorId || existingDoctorUser.doctorId.toString() !== String(linkedDoctorId)) {
        existingDoctorUser.doctorId = linkedDoctorId;
        await existingDoctorUser.save();
        console.log(`[SEED] Linked doctor account to profile: ${acc.email}`);
      } else {
        console.log(`[SEED] Doctor account already exists: ${acc.email}`);
      }
    }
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
