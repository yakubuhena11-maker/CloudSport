import nodemailer from 'nodemailer';

function configuredTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendEmail({ to, subject, text }) {
  const transport = configuredTransport();
  if (!transport) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP is not configured');
    }
    console.log(`[email:${subject}] ${to}\n${text}`);
    return;
  }
  await transport.sendMail({
    from: process.env.EMAIL_FROM || 'CloudSport <no-reply@example.com>',
    to,
    subject,
    text,
  });
}
