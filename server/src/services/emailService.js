const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

export async function sendEmail({ to, subject, text }) {
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.EMAIL_FROM;
  if (!apiKey || !fromEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Brevo email is not configured');
    }
    console.log(`[email:${subject}] ${to}\n${text}`);
    return;
  }

  const response = await fetch(BREVO_SEND_URL, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      accept: 'application/json',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        name: process.env.EMAIL_FROM_NAME || 'CloudSport',
        email: fromEmail,
    },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Brevo email request failed: ${response.status} ${detail}`);
  }
}
