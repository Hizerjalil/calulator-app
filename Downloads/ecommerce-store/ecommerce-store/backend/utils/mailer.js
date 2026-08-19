// utils/mailer.js
// Sends OTP emails via Gmail SMTP using nodemailer.
//
// SETUP REQUIRED (Gmail blocks plain-password SMTP logins):
// 1. Enable 2-Step Verification on the Gmail account (hizerjalil85@gmail.com).
// 2. Create an "App Password": https://myaccount.google.com/apppasswords
//    (choose app: Mail, device: Other -> "ShopEase")
// 3. Put the 16-character app password (no spaces) into backend/.env as EMAIL_PASS.
//    Never use the real Gmail account password here.

const nodemailer = require('nodemailer');

const EMAIL_USER = process.env.EMAIL_USER || 'hizerjalil85@gmail.com';
const EMAIL_PASS = process.env.EMAIL_PASS || '';

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS,
      },
    });
  }
  return transporter;
}

/**
 * Sends a 6-digit OTP code to the given email address.
 * In development (no EMAIL_PASS configured), it logs the OTP to the console
 * instead of failing, so the app is still usable without email setup.
 */
async function sendOtpEmail(toEmail, otp) {
  if (!EMAIL_PASS) {
    console.log(`\n[DEV MODE — no EMAIL_PASS set] OTP for ${toEmail}: ${otp}\n`);
    return { devMode: true };
  }

  const mailOptions = {
    from: `"ShopEase" <${EMAIL_USER}>`,
    to: toEmail,
    subject: 'Your ShopEase verification code',
    text: `Your ShopEase verification code is: ${otp}\n\nThis code expires in 10 minutes. If you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family: sans-serif; max-width: 420px; margin: 0 auto;">
        <h2 style="color:#4f46e5;">ShopEase</h2>
        <p>Your verification code is:</p>
        <p style="font-size: 28px; font-weight: 800; letter-spacing: 4px;">${otp}</p>
        <p style="color:#6b6b7b; font-size: 13px;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
  };

  await getTransporter().sendMail(mailOptions);
  return { devMode: false };
}

module.exports = { sendOtpEmail };
