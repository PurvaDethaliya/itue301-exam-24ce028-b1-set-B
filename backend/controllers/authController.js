const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * POST /api/v1/auth/register
 * Public patient registration. Ignores any client-supplied role and always assigns 'patient'.
 */
async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required'
      });
    }

    if (typeof password !== 'string' || password.trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const userPayload = {
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: 'patient'
    };

    if (phone !== undefined && phone !== null && String(phone).trim() !== '') {
      userPayload.phone = String(phone).trim();
    }

    const user = await User.create(userPayload);

    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || null,
        role: user.role,
        doctorId: user.doctorId || null
      }
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/auth/login
 * Public login endpoint. Verifies password with bcrypt and issues 1-hour JWT { id, role }.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isPasswordValid = await bcrypt.compare(String(password), user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new Error('JWT_SECRET environment variable is not configured'));
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role
      },
      secret,
      { expiresIn: '1h' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || null,
        role: user.role,
        doctorId: user.doctorId || null
      }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login
};
