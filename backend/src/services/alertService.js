const Alert = require("../models/Alert");
const Sensor = require("../models/Sensor");

const { emitNewAlert, emitAlertUpdated } = require("./notificationService");

const ACTIVE_STATUSES = ["open", "acknowledged", "in-progress"];

const determineSeverity = (readingData = {}) => {
  const level = Number(readingData.waterLevelCm);
  if (!Number.isFinite(level)) {
    return "low";
  }
  if (level >= 150) return "critical";
  if (level >= 100) return "high";
  if (level >= 50) return "medium";
  return "low";
};

const buildAlertContent = ({ sensor, readingData, severity }) => {
  const level = readingData?.waterLevelCm;
  const title = `High water level detected at ${sensor.name}`;
  const messageParts = [
    `Sensor ${sensor.sensorId} reported water level ${level} cm.`,
    `Location: ${sensor.location.address} (Ward ${sensor.location.wardNumber}).`,
    `Severity: ${severity}.`,
  ];
  return { title, message: messageParts.join(" ") };
};

const checkForDuplicateAlerts = async (sensorObjectId) => {
  const since = new Date(Date.now() - 30 * 60 * 1000);
  const dup = await Alert.findOne({
    sensor: sensorObjectId,
    status: { $in: ACTIVE_STATUSES },
    createdAt: { $gte: since },
  }).sort({ createdAt: -1 });
  return dup;
};

const createAlert = async (sensorId, readingData, { io } = {}) => {
  const sensorIdNorm = String(sensorId).trim().toUpperCase();
  const sensor = await Sensor.findOne({ sensorId: sensorIdNorm });
  if (!sensor) {
    const error = new Error("Sensor not found");
    error.statusCode = 404;
    throw error;
  }

  const duplicate = await checkForDuplicateAlerts(sensor._id);
  if (duplicate) {
    return { alert: duplicate, created: false, duplicate: true };
  }

  const severity = determineSeverity(readingData);
  const { title, message } = buildAlertContent({ sensor, readingData, severity });

  const alert = await Alert.create({
    sensor: sensor._id,
    reading: readingData?.readingId,
    title,
    message,
    category: "flood-risk",
    severity,
    wardNumber: sensor.location.wardNumber,
    status: "open",
    escalationLevel: 0,
  });

  await emitNewAlert(io, alert);
  return { alert, created: true, duplicate: false };
};

const updateAlertStatus = async (alertId, status, data = {}, { io } = {}) => {
  const allowed = ["open", "acknowledged", "in-progress", "resolved", "dismissed"];
  if (!allowed.includes(status)) {
    const error = new Error("Invalid status");
    error.statusCode = 422;
    throw error;
  }

  const alert = await Alert.findById(alertId);
  if (!alert) {
    const error = new Error("Alert not found");
    error.statusCode = 404;
    throw error;
  }

  alert.status = status;
  if (data.acknowledgedBy) alert.acknowledgedBy = data.acknowledgedBy;
  if (data.acknowledgedAt) alert.acknowledgedAt = data.acknowledgedAt;
  if (status === "resolved" && !alert.resolvedAt) alert.resolvedAt = new Date();
  if (data.escalationLevel !== undefined) alert.escalationLevel = data.escalationLevel;

  await alert.save();
  await emitAlertUpdated(io, alert);
  return alert;
};

const getActiveAlertsByWard = async (ward) => {
  const wardNumber = Number(ward);
  if (!Number.isFinite(wardNumber)) {
    const error = new Error("Invalid ward");
    error.statusCode = 422;
    throw error;
  }
  return Alert.find({ wardNumber, status: { $in: ACTIVE_STATUSES } }).sort({ createdAt: -1 });
};

module.exports = {
  createAlert,
  updateAlertStatus,
  getActiveAlertsByWard,
  checkForDuplicateAlerts,
  determineSeverity,
};

