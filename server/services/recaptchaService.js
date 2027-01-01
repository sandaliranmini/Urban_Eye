const verifyRecaptcha = async (token) => {
  if (process.env.RECAPTCHA_ENABLED !== 'true') {
    return process.env.NODE_ENV !== 'production';
  }

  const secretKey = process.env.RECAPTCHA_SECRET_KEY;

  if (!secretKey || !token) {
    return false;
  }

  try {
    const response = await fetch(
      'https://www.google.com/recaptcha/api/siteverify',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          secret: secretKey,
          response: token,
        }),
      }
    );

    const data = await response.json();
    return data.success === true;
  } catch (error) {
    console.error('reCAPTCHA verification failed:', error.message);
    return false;
  }
};

module.exports = { verifyRecaptcha };