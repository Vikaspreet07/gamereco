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
  const emailRegex = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
  if (!emailRegex.test(normalized) || normalized.length > 254 || normalized.includes('..')) {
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

export function mailConfigured() {
  const env = process.env;
  if (!env.SMTP_USER) return false;
  if (env.MAIL_TRANSPORT === 'gmail-api') {
    return Boolean(env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN);
  }
  return Boolean(env.SMTP_PASS);
}

async function sendWithGmail(message) {
  const token = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: process.env.GMAIL_CLIENT_ID,
      client_secret: process.env.GMAIL_CLIENT_SECRET,
      refresh_token: process.env.GMAIL_REFRESH_TOKEN,
    }),
  });
  if (!token.ok) throw new Error('Gmail authorization failed');
  const { access_token } = await token.json();
  if (!access_token) throw new Error('Missing Gmail authorization');
  // Build MIME locally. The sender's credentials never reach the browser.
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
  const mime = await transport.sendMail(message);
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: mime.message.toString('base64url') }),
  });
  if (!response.ok || !(await response.json()).id) throw new Error('Gmail rejected the message');
}

export async function sendOtpEmail({ toEmail, otpCode, purpose }) {
  if (!mailConfigured()) throw new Error('Email not configured');
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  const title = purpose === 'reset' ? 'Reset your password' : 'Verify your email';
  const instruction = purpose === 'reset'
    ? 'Enter this code in GameReco to choose a new password.'
    : 'Enter this code in GameReco to finish creating your account.';
  const footer = 'This code expires in 10 minutes. Never share it. If you didn’t request it, ignore this email.';
  const message = {
    from: { name: 'GameReco', address: SMTP_FROM || SMTP_USER },
    to: { address: toEmail },
    subject: 'GameReco · ' + title,
    text: [title, instruction, otpCode, footer].join('\n\n'),
    html: '<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto;padding:28px;border-radius:20px;background:#101827;color:#f8fafc">' +
      '<strong style="color:#89f7ff">gamereco</strong><h2>' + title + '</h2><p>' + instruction + '</p>' +
      '<div style="background:#060d19;color:#ffcb68;text-align:center;font-size:30px;letter-spacing:6px;border-radius:12px;padding:18px">' +
      escapeHtml(otpCode) + '</div><p style="font-size:13px;color:#bfccdd">' + footer + '</p></div>',
    disableFileAccess: true, disableUrlAccess: true,
  };
  if (process.env.MAIL_TRANSPORT === 'gmail-api') return sendWithGmail(message);
  const port = Number(SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465, requireTLS: true,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  const info = await transport.sendMail(message);
  if (!info.accepted?.length) throw new Error('Email was not accepted');
}
