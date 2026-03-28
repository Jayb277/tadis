const Alert = require("../models/Alert");
const Engineer = require("../models/Engineer");

const { emitAlertUpdated } = require("./notificationService");
const { sendEscalation } = require("./smsService");

const FIVE_MINUTES_MS = 5 * 60 * 1000;

const thresholds = [
  { minutes: 15, level: 1, fn: "escalateToSupervisor" },
  { minutes: 30, level: 2, fn: "escalateToSeniorEngineer" },
  { minutes: 60, level: 3, fn: "escalateToAdjacentWards" },
  { minutes: 90, level: 4, fn: "escalateToCommissioner" },
];

const minutesSince = (date) => Math.floor((Date.now() - new Date(date).getTime()) / 60000);

const getAdjacentWards = (wardNumber) => {
  const w = Number(wardNumber);
  if (!Number.isFinite(w)) return [];
  const candidates = [w - 1, w + 1];
  return candidates.filter((x) => Number.isInteger(x) && x >= 1 && x <= 999);
};

const uniquePhones = (phones) => Array.from(new Set((phones || []).filter(Boolean)));

const escalateToSupervisor = async ({ alert, io }) => {
  // No explicit "supervisor" role exists in the model; we treat `admin` as supervisor.
  const supervisors = await Engineer.find({ role: "admin", isActive: true }).select("phone");
  const phones = uniquePhones(supervisors.map((s) => s.phone));
  await sendEscalation({ phones, alert, level: 1 });

  if (io) {
    io.to("commissioner").emit("alert:escalated", { alertId: String(alert._id), escalationLevel: 1 });
  }
};

const escalateToSeniorEngineer = async ({ alert, io }) => {
  // No explicit "senior" role exists; escalate to engineers assigned to the alert ward.
  const wardNumber = alert?.wardNumber;
  const engineers = await Engineer.find({ assignedWards: wardNumber, isActive: true }).select("phone");
  const phones = uniquePhones(engineers.map((e) => e.phone));
  await sendEscalation({ phones, alert, level: 2 });

  if (io) {
    io.to(`ward:${wardNumber}`).emit("alert:escalated", { alertId: String(alert._id), escalationLevel: 2 });
  }
};

const escalateToAdjacentWards = async ({ alert, io }) => {
  const adjacentWards = getAdjacentWards(alert?.wardNumber);
  if (adjacentWards.length === 0) return;

  const engineers = await Engineer.find({ assignedWards: { $in: adjacentWards }, isActive: true }).select("phone");
  const phones = uniquePhones(engineers.map((e) => e.phone));
  await sendEscalation({ phones, alert, level: 3 });

  if (io) {
    adjacentWards.forEach((wardNumber) => {
      io.to(`ward:${wardNumber}`).emit("alert:escalated", { alertId: String(alert._id), escalationLevel: 3 });
    });
  }
};

const escalateToCommissioner = async ({ alert, io }) => {
  const commissioners = await Engineer.find({ role: { $in: ["commissioner", "admin"] }, isActive: true }).select("phone");
  const phones = uniquePhones(commissioners.map((e) => e.phone));
  await sendEscalation({ phones, alert, level: 4 });

  if (io) {
    io.to("commissioner").emit("alert:escalated", { alertId: String(alert._id), escalationLevel: 4 });
  }
};

const escalationFns = {
  escalateToSupervisor,
  escalateToSeniorEngineer,
  escalateToAdjacentWards,
  escalateToCommissioner,
};

const processEscalationsOnce = async ({ io } = {}) => {
  const candidates = await Alert.find({
    status: "open",
    acknowledgedAt: { $exists: false },
  }).sort({ createdAt: 1 });

  for (const alert of candidates) {
    const ageMinutes = minutesSince(alert.createdAt);
    const next = thresholds.find((t) => ageMinutes >= t.minutes && alert.escalationLevel < t.level);
    if (!next) continue;

    alert.escalationLevel = next.level;
    await alert.save();

    const fn = escalationFns[next.fn];
    if (fn) {
      await fn({ alert, io });
    }

    await emitAlertUpdated(io, alert);
  }
};

let intervalHandle = null;

const startEscalationJob = ({ io } = {}) => {
  if (intervalHandle) return intervalHandle;
  intervalHandle = setInterval(() => {
    processEscalationsOnce({ io }).catch((err) => console.error("[ESCALATION_JOB_ERROR]", err));
  }, FIVE_MINUTES_MS);
  return intervalHandle;
};

const stopEscalationJob = () => {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
};

module.exports = {
  startEscalationJob,
  stopEscalationJob,
  processEscalationsOnce,
  escalateToSupervisor,
  escalateToSeniorEngineer,
  escalateToAdjacentWards,
  escalateToCommissioner,
};

