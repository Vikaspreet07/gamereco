import nodemailer from 'nodemailer';

// Loaded only by the local test runner. No delivery bypass exists in server code.
export function installMailbox() {
  process.env.MAIL_TRANSPORT = 'smtp';
  process.env.SMTP_USER = 'mail@sec-test.local';
  process.env.SMTP_PASS = 'mock-only';
  process.env.SMTP_HOST = 'smtp.gmail.com';
  process.env.SMTP_PORT = '465';
  const outbox = new Map();
  const original = nodemailer.createTransport;
  nodemailer.createTransport = options => {
    if (options.streamTransport) return original(options);
    if (options.auth.pass !== 'mock-only' || !options.requireTLS) throw new Error('Unexpected SMTP configuration');
    return {
      async sendMail(message) {
        const email = message.to.address;
        if (email.startsWith('fail-')) throw new Error('Simulated delivery failure');
        const code = message.text.match(/\b\d{6}\b/)[0];
        outbox.set(email, { code, subject: message.subject });
        return { accepted: [email] };
      },
    };
  };
  return { outbox, restore() { nodemailer.createTransport = original; } };
}
