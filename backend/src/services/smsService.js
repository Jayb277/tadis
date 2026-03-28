/* eslint-disable no-console */

// Production-ready (Twilio) outline:
// const twilio = require("twilio");
// const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
// const from = process.env.TWILIO_FROM_NUMBER;
// async function sendSms(to, body) { return client.messages.create({ to, from, body }); }

const sendSmsMock = async (to, body) => {
  console.log(`[SMS][MOCK] to=${to} body="${body}"`);
};

const sendOtp = async ({ phone, otp }) => {
  if (!phone) return;
  await sendSmsMock(phone, `Your TADIS OTP is ${otp}. It expires in 10 minutes.`);
};

const sendAlertToEngineer = async ({ phone, alert }) => {
  if (!phone || !alert) return;
  await sendSmsMock(phone, `TADIS ALERT (${alert.severity.toUpperCase()}) Ward ${alert.wardNumber}: ${alert.title}`);
};

const sendAlertToCitizens = async ({ phones = [], alert }) => {
  if (!alert || !Array.isArray(phones) || phones.length === 0) return;
  await Promise.all(phones.filter(Boolean).map((phone) => sendSmsMock(phone, `TADIS Ward ${alert.wardNumber} alert: ${alert.title}`)));
};

const sendEscalation = async ({ phones = [], alert, level }) => {
  if (!alert || !Array.isArray(phones) || phones.length === 0) return;
  await Promise.all(
    phones.filter(Boolean).map((phone) => sendSmsMock(phone, `TADIS ESCALATION L${level} Ward ${alert.wardNumber}: ${alert.title}`))
  );
};

const sendResolutionConfirmation = async ({ phone, alert }) => {
  if (!phone || !alert) return;
  await sendSmsMock(phone, `TADIS update: Alert resolved for Ward ${alert.wardNumber}: ${alert.title}`);
};

module.exports = {
  sendOtp,
  sendAlertToEngineer,
  sendAlertToCitizens,
  sendEscalation,
  sendResolutionConfirmation,
};

