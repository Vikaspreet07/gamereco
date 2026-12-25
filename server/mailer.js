import dns from 'node:dns/promises';
import nodemailer from 'nodemailer';

const BLOCKED_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
  'invalid.com',
  'localhost',
  'gamereco.app',
  'mailinator.com',
  'guerrillamail.com',
  'tempmail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
]);

/**
 * Validates that an email is properly formatted, not on a disposable/fake domain,
 * and has valid DNS MX records capable of receiving real email.
 */
export async function validateRealEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(normalized) || normalized.length > 254) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const domain = normalized.split('@')[1];
  if (BLOCKED_DOMAINS.has(domain)) {
    return { valid: false, reason: 'Please use a real personal email address (fake or disposable domains are not allowed).' };
  }

  // Allow synthetic .local domains only during automated test runs
  if (process.env.NODE_ENV === 'test' && domain.endsWith('.local')) {
    return { valid: true, email: normalized };
  }

  try {
    const mx = await dns.resolveMx(domain);
    if (!mx || mx.length === 0) {
      return { valid: false, reason: 'This email domain cannot receive emails. Please use a real email address.' };
    }
  } catch {
    return { valid: false, reason: 'Email domain could not be verified. Please use a real email address.' };
  }

  return { valid: true, email: normalized };
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sends a 6-digit verification OTP to the user's real email via SMTP (nodemailer).
 */
export async function sendOtpEmail({ toEmail, name, otpCode }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    if (process.env.NODE_ENV === 'test') {
      return { sent: true, mode: 'test' };
    }
    return {
      sent: false,
      error:
        'Email OTP service is not configured on the server yet. Set SMTP_HOST, SMTP_USER, and SMTP_PASS (e.g. Gmail App Password or Resend SMTP) to send real OTP emails.',
    };
  }

  const port = Number(SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  const safeName = escapeHtml(name);
  const fromAddress = SMTP_FROM || `gamereco <${SMTP_USER}>`;
  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: `${otpCode} is your gamereco verification code`,
    text: `Hi ${name},\n\nYour gamereco verification OTP is: ${otpCode}\n\nThis code expires in 10 minutes. If you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #F2F0EC; border-radius: 16px; color: #141414;">
        <h2 style="margin: 0 0 12px;">Verify your gamereco account</h2>
        <p style="font-size: 14px; line-height: 1.5; margin: 0 0 20px;">Hi ${safeName}, enter this 6-digit code to activate your account:</p>
        <div style="background: #141414; color: #E5A035; font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; padding: 16px; border-radius: 12px;">
          ${otpCode}
        </div>
        <p style="font-size: 12px; color: #555; margin: 20px 0 0;">This code expires in 10 minutes. Never share it with anyone.</p>
      </div>
    `,
  });

  return { sent: true, mode: 'smtp' };
}
