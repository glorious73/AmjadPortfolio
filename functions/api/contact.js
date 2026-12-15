const MAX_MESSAGE_LENGTH = 5000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let payload;
  try {
    payload = await request.json();
  } catch (err) {
    return json({ ok: false, error: 'Invalid request body' }, 400);
  }

  // Honeypot: bots fill this field, humans never do. Pretend success.
  if (payload.website) {
    return json({ ok: true });
  }

  const name = String(payload.Name || '').trim();
  const email = String(payload.Email || '').trim();
  const topic = String(payload.Topic || '').trim();
  const message = String(payload.Message || '').trim();
  const lang = payload.Lang === 'ar' ? 'ar' : 'en';

  if (!name || !email || !message) {
    return json({ ok: false, error: 'Missing required fields' }, 400);
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ ok: false, error: 'Invalid email address' }, 400);
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return json({ ok: false, error: 'Message too long' }, 400);
  }

  if (!env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not configured in Pages environment variables');
    return json({ ok: false, error: 'Contact form is not configured' }, 500);
  }

  const from = env.CONTACT_FROM_EMAIL || 'iamamjad.com Contact Form <no-reply@iamamjad.com>';
  const to = env.CONTACT_TO_EMAIL || 'amjadmh73@gmail.com';

  const subject = `[${topic || 'General Inquiry'}] Message from ${name}`;
  const text = `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\nLanguage: ${lang}\n\n${message}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #2d2a29;">
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Topic:</strong> ${escapeHtml(topic)}</p>
      <p><strong>Language:</strong> ${escapeHtml(lang)}</p>
      <hr style="border: none; border-top: 1px solid #e8e4e2; margin: 16px 0;" />
      <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
    </div>`;

  let resendResponse;
  try {
    resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject,
        text,
        html
      })
    });
  } catch (err) {
    console.error('Resend request failed:', err);
    return json({ ok: false, error: 'Could not reach the email service' }, 502);
  }

  if (!resendResponse.ok) {
    const body = await resendResponse.text().catch(() => '');
    console.error(`Resend error ${resendResponse.status}: ${body}`);
    return json({ ok: false, error: 'Could not send the message' }, 502);
  }

  return json({ ok: true });
}

export function onRequestGet() {
  return json({ ok: false, error: 'Method not allowed' }, 405);
}
