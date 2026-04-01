const express = require("express");
const { body, param } = require("express-validator");

const Sensor = require("../models/Sensor");
const Reading = require("../models/Reading");
const Alert = require("../models/Alert");
const Citizen = require("../models/Citizen");
const auth = require("../middleware/auth");
const { commissionerOnly } = require("../middleware/roleCheck");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");
const { createAlert } = require("../services/alertService");
const { sendAlertToCitizens } = require("../services/smsService");

const router = express.Router();

// ESP32 ingestion endpoint
router.post(
  "/sensors/reading",
  [
    body("sensorId").isString().trim().notEmpty().withMessage("sensorId is required"),
    body("capturedAt").optional().isISO8601().withMessage("capturedAt must be ISO8601"),
    body("waterLevelCm").isFloat({ min: 0, max: 2000 }).withMessage("waterLevelCm must be between 0 and 2000"),
    body("flowRateLpm").optional().isFloat({ min: 0, max: 100000 }),
    body("rainfallMm").optional().isFloat({ min: 0, max: 1000 }),
    body("temperatureC").optional().isFloat({ min: -50, max: 80 }),
    body("qualityScore").optional().isFloat({ min: 0, max: 100 }),
    body("batteryLevel").optional().isFloat({ min: 0, max: 100 }),
    body("firmwareVersion").optional().isString().trim().isLength({ max: 30 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const sensorId = req.body.sensorId.trim().toUpperCase();
    const sensor = await Sensor.findOne({ sensorId });
    if (!sensor) {
      return res.status(404).json({ success: false, message: "Sensor not found" });
    }

    const capturedAt = req.body.capturedAt ? new Date(req.body.capturedAt) : new Date();

    const reading = await Reading.create({
      sensor: sensor._id,
      waterLevelCm: req.body.waterLevelCm,
      flowRateLpm: req.body.flowRateLpm ?? 0,
      rainfallMm: req.body.rainfallMm ?? 0,
      temperatureC: req.body.temperatureC,
      qualityScore: req.body.qualityScore ?? 100,
      capturedAt,
      source: "sensor",
      isAnomaly: false,
    });

    sensor.lastSeenAt = new Date();
    if (req.body.batteryLevel !== undefined) {
      sensor.batteryLevel = req.body.batteryLevel;
    }
    if (req.body.firmwareVersion) {
      sensor.firmwareVersion = req.body.firmwareVersion.trim();
    }
    if (sensor.status === "inactive") {
      sensor.status = "active";
    }
    await sensor.save();

    const io = req.app.get("io");
    if (io) {
      const sensorPayload = {
        sensorId: sensor.sensorId,
        wardNumber: sensor.location.wardNumber,
        waterLevelCm: reading.waterLevelCm,
        flowRateLpm: reading.flowRateLpm,
        capturedAt: reading.capturedAt,
      };
      io.to(`ward:${sensor.location.wardNumber}`).emit("sensor:reading", {
        sensorId: sensor.sensorId,
        wardNumber: sensor.location.wardNumber,
        reading: {
          id: String(reading._id),
          waterLevelCm: reading.waterLevelCm,
          flowRateLpm: reading.flowRateLpm,
          rainfallMm: reading.rainfallMm,
          capturedAt: reading.capturedAt,
        },
      });
      io.to(`ward:${sensor.location.wardNumber}`).emit("sensor_update", sensorPayload);
      io.to("commissioner").emit("sensor_update", sensorPayload);
    }

    // Best-effort: create an alert from sensor reading (severity + duplicate prevention).
    try {
      const readingData = {
        readingId: reading._id,
        waterLevelCm: reading.waterLevelCm,
        flowRateLpm: reading.flowRateLpm,
        rainfallMm: reading.rainfallMm,
        temperatureC: reading.temperatureC,
        qualityScore: reading.qualityScore,
      };
      const alertResult = await createAlert(sensorId, readingData, { io });
      if (alertResult?.created && alertResult?.alert?.severity === "critical") {
        const citizens = await Citizen.find({
          wardNumber: sensor.location.wardNumber,
          isVerified: true,
          isActive: true,
        }).select("phone");
        await sendAlertToCitizens({
          phones: citizens.map((c) => c.phone).filter(Boolean),
          alert: alertResult.alert,
        });
      }
    } catch (err) {
      console.error("[ALERT_CREATE_ERROR]", err?.message || err);
    }

    if (io) {
      const activeAlertCount = await Alert.countDocuments({
        wardNumber: sensor.location.wardNumber,
        status: { $in: ["open", "acknowledged", "in-progress"] },
      });
      io.to(`ward:${sensor.location.wardNumber}`).emit("ward_stats", {
        wardNumber: sensor.location.wardNumber,
        waterLevelCm: reading.waterLevelCm,
        flowRateLpm: reading.flowRateLpm,
        activeAlertCount,
      });
      io.to("commissioner").emit("ward_stats", {
        wardNumber: sensor.location.wardNumber,
        waterLevelCm: reading.waterLevelCm,
        flowRateLpm: reading.flowRateLpm,
        activeAlertCount,
      });
    }

    return res.status(201).json({
      success: true,
      data: {
        readingId: String(reading._id),
        sensorId: sensor.sensorId,
        receivedAt: reading.receivedAt,
      },
    });
  })
);

router.get(
  "/sensors/:sensorId",
  [param("sensorId").isString().trim().notEmpty().withMessage("sensorId is required"), validate],
  asyncHandler(async (req, res) => {
    const sensorId = req.params.sensorId.trim().toUpperCase();
    const sensor = await Sensor.findOne({ sensorId });
    if (!sensor) {
      return res.status(404).json({ success: false, message: "Sensor not found" });
    }

    const lastReading = await Reading.findOne({ sensor: sensor._id }).sort({ capturedAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        sensor,
        lastReading,
      },
    });
  })
);

router.get(
  "/sensors/status/all",
  auth,
  commissionerOnly,
  asyncHandler(async (_req, res) => {
    const [counts, sensors] = await Promise.all([
      Sensor.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Sensor.find({}).select("sensorId name status batteryLevel lastSeenAt location firmwareVersion").sort({ updatedAt: -1 }),
    ]);

    const byStatus = counts.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      data: {
        counts: {
          active: byStatus.active || 0,
          inactive: byStatus.inactive || 0,
          maintenance: byStatus.maintenance || 0,
          faulty: byStatus.faulty || 0,
        },
        sensors,
      },
    });
  })
);

module.exports = router;

