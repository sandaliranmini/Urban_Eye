// Optional SMS notification service.
// SMS is skipped safely when provider credentials are not configured.

async function sendSMS({ to, message }) {
  const apiUrl = process.env.SMS_API_URL;
  const apiKey = process.env.SMS_API_KEY;

  if (!apiUrl || !apiKey) {
    console.log('[sms] SMS provider not configured. Skipping SMS.');
    return { skipped: true };
  }

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ to, message }),
    });

    if (!response.ok) {
      throw new Error(`SMS provider returned status ${response.status}`);
    }

    console.log(`[sms] Message sent to ${to}`);
    return { success: true };
  } catch (err) {
    console.error(`[sms] Failed to send SMS to ${to}:`, err.message);
    return { success: false, error: err.message };
  }
}

module.exports = { sendSMS };
