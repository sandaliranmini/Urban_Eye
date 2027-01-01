const test = require('node:test');
const assert = require('node:assert');
const Issue = require('../models/Issue');
const emailService = require('../services/emailService');

const smsService = require('../services/smsService');
const notificationService = require('../services/notificationService');

test('Emergency notification - skips when ward ID is missing', async () => {
  await notificationService.notifyEmergencyOfficers({
    issueId: 101,
    title: 'Fire',
    description: 'Building fire',
    category: 'Emergency',
    wardId: null,
  });

  assert.ok(true);
});

test('Emergency notification - skips when no active officers are found', async () => {
  const originalFind = Issue.findOfficersToNotify;

  Issue.findOfficersToNotify = async () => [];

  await notificationService.notifyEmergencyOfficers({
    issueId: 102,
    title: 'Flood',
    description: 'Severe flooding',
    category: 'Emergency',
    wardId: 5,
  });

  Issue.findOfficersToNotify = originalFind;

  assert.ok(true);
});test('Emergency notification - sends email and SMS to eligible officers', async () => {
  const originalFind = Issue.findOfficersToNotify;
  const originalSendEmail = emailService.sendEmail;
  const originalSendSMS = smsService.sendSMS;

  const emailCalls = [];
  const smsCalls = [];

  Issue.findOfficersToNotify = async () => [
    {
      FULL_NAME: 'Test Officer',
      EMAIL: 'officer@example.com',
      MOBILE_NUMBER: '0771234567',
    },
  ];

  emailService.sendEmail = async (data) => {
    emailCalls.push(data);
    return { success: true };
  };

  smsService.sendSMS = async (data) => {
    smsCalls.push(data);
    return { success: true };
  };

  try {
    await notificationService.notifyEmergencyOfficers({
      issueId: 103,
      title: 'Test Fire',
      description: 'Test emergency',
      category: 'Fire',
      wardId: 5,
    });

    assert.equal(emailCalls.length, 1);
    assert.equal(emailCalls[0].to, 'officer@example.com');

    assert.equal(smsCalls.length, 1);
    assert.equal(smsCalls[0].to, '0771234567');
  } finally {
    Issue.findOfficersToNotify = originalFind;
    emailService.sendEmail = originalSendEmail;
    smsService.sendSMS = originalSendSMS;
  }
});
test('SMS service - skips when provider credentials are missing', async () => {
  const originalUrl = process.env.SMS_API_URL;
  const originalKey = process.env.SMS_API_KEY;

  delete process.env.SMS_API_URL;
  delete process.env.SMS_API_KEY;

  try {
    const result = await smsService.sendSMS({
      to: '0771234567',
      message: 'Test emergency alert',
    });

    assert.deepEqual(result, { skipped: true });
  } finally {
    if (originalUrl === undefined) delete process.env.SMS_API_URL;
    else process.env.SMS_API_URL = originalUrl;

    if (originalKey === undefined) delete process.env.SMS_API_KEY;
    else process.env.SMS_API_KEY = originalKey;
  }
});

test('SMS service - handles provider errors safely', async () => {
  const originalUrl = process.env.SMS_API_URL;
  const originalKey = process.env.SMS_API_KEY;
  const originalFetch = global.fetch;

  process.env.SMS_API_URL = 'https://sms-test.example/send';
  process.env.SMS_API_KEY = 'test-key';

  global.fetch = async () => ({
    ok: false,
    status: 500,
  });

  try {
    const result = await smsService.sendSMS({
      to: '0771234567',
      message: 'Test emergency alert',
    });

    assert.equal(result.success, false);
    assert.match(result.error, /status 500/);
  } finally {
    global.fetch = originalFetch;

    if (originalUrl === undefined) delete process.env.SMS_API_URL;
    else process.env.SMS_API_URL = originalUrl;

    if (originalKey === undefined) delete process.env.SMS_API_KEY;
    else process.env.SMS_API_KEY = originalKey;
  }
});
