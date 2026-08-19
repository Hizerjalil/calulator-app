// routes/auth.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb } = require('../db');
const { JWT_SECRET } = require('../middleware/auth');
const { sendOtpEmail } = require('../utils/mailer');

const router = express.Router();

const OTP_TTL_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 45;

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
}

// POST /api/auth/send-otp   { email }
router.post('/send-otp', async (req, res) => {
  const { email } = req.body;

  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  const normalizedEmail = email.toLowerCase();

  try {
    const db = await getDb();
    const existingUser = await db.get('SELECT id FROM users WHERE email = ?', normalizedEmail);
    if (existingUser) {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }

    const recent = await db.get(
      `SELECT created_at FROM otps WHERE email = ? ORDER BY created_at DESC LIMIT 1`,
      normalizedEmail
    );
    
    if (recent) {
      const secondsSince = (Date.now() - new Date(recent.created_at + 'Z').getTime()) / 1000;
      if (secondsSince < OTP_RESEND_COOLDOWN_SECONDS) {
        return res.status(429).json({
          error: `Please wait ${Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - secondsSince)}s before requesting another code.`,
        });
      }
    }

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000).toISOString();

    await db.run('DELETE FROM otps WHERE email = ?', normalizedEmail);
    await db.run('INSERT INTO otps (email, otp, expires_at) VALUES (?, ?, ?)', normalizedEmail, otp, expiresAt);

    const result = await sendOtpEmail(normalizedEmail, otp);
    res.json({
      message: 'Verification code sent. Please check your inbox.',
      ...(result.devMode ? { devOtp: otp } : {}),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not send verification email. Please try again shortly.' });
  }
});

// POST /api/auth/register   { name, email, password, otp }
router.post('/register', async (req, res) => {
  const { name, email, password, otp } = req.body;

  if (!name || !email || !password || !otp) {
    return res.status(400).json({ error: 'Name, email, password, and verification code are all required.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const normalizedEmail = email.toLowerCase();

  try {
    const db = await getDb();
    const existing = await db.get('SELECT id FROM users WHERE email = ?', normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }

    const otpRow = await db.get('SELECT * FROM otps WHERE email = ? ORDER BY created_at DESC LIMIT 1', normalizedEmail);

    if (!otpRow || otpRow.otp !== String(otp).trim()) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }
    if (new Date(otpRow.expires_at + 'Z').getTime() < Date.now()) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = await db.run('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', name.trim(), normalizedEmail, passwordHash);

    await db.run('DELETE FROM otps WHERE email = ?', normalizedEmail);

    const user = { id: result.lastID, name: name.trim(), email: normalizedEmail };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to register.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const db = await getDb();
    const row = await db.get('SELECT * FROM users WHERE email = ?', email.toLowerCase());
    
    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = { id: row.id, name: row.name, email: row.email };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to login.' });
  }
});

// GET /api/auth/me
router.get('/me', require('../middleware/auth').requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
