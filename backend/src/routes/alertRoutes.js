const express = require("express");
const { param, query, body } = require("express-validator");

const Alert = require("../models/Alert");
const auth = require("../middleware/auth");
const { engineerOnly, commissionerOnly } = require("../middleware/roleCheck");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

const ensureWardAccessToAlert = (user, alert) => {
  if (user.role === "admin" || user.role === "commissioner") {
    return;
  }
  const wards = Array.isArray(user.assignedWards) ? user.assignedWards : [];
  if (!wards.includes(alert.wardNumber)) {
    const error = new Error("Forbidden: You do not have access to this ward");
    error.statusCode = 403;
    throw error;
  }
};

router.get(
  "/alerts/active",
  auth,
  engineerOnly,
  [
    query("status").optional().isIn(["open", "acknowledged", "in-progress", "resolved", "dismissed"]),
    query("severity").optional().isIn(["low", "medium", "high", "critical"]),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const wards = Array.isArray(req.user.assignedWards) ? req.user.assignedWards : [];
    const baseStatuses = ["open", "acknowledged", "in-progress"];
    const statusFilter = req.query.status ? [req.query.status] : baseStatuses;

    const filter = {
      wardNumber: { $in: wards },
      status: { $in: statusFilter },
    };
    if (req.query.severity) {
      filter.severity = req.query.severity;
    }

    const alerts = await Alert.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate({
        path: "sensor",
        select: "sensorId name location status batteryLevel firmwareVersion lastSeenAt",
      })
      .populate({
        path: "reading",
        select: "waterLevelCm flowRateLpm rainfallMm temperatureC qualityScore capturedAt",
      });
    res.status(200).json({ success: true, data: { alerts } });
  })
);

router.get(
  "/alerts/ward/:ward",
  [param("ward").isInt({ min: 1, max: 999 }).withMessage("ward must be a positive integer"), validate],
  asyncHandler(async (req, res) => {
    const ward = Number(req.params.ward);
    const alerts = await Alert.find({
      wardNumber: ward,
      status: { $in: ["open", "acknowledged", "in-progress"] },
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .populate({
        path: "sensor",
        select: "sensorId name location status batteryLevel firmwareVersion lastSeenAt",
      })
      .populate({
        path: "reading",
        select: "waterLevelCm flowRateLpm rainfallMm temperatureC qualityScore capturedAt",
      });

    res.status(200).json({ success: true, data: { wardNumber: ward, alerts } });
  })
);

router.post(
  "/alerts/:alertId/acknowledge",
  auth,
  engineerOnly,
  [param("alertId").isMongoId().withMessage("alertId must be a valid id"), validate],
  asyncHandler(async (req, res) => {
    const alert = await Alert.findById(req.params.alertId);
    if (!alert) {
      return res.status(404).json({ success: false, message: "Alert not found" });
    }

    ensureWardAccessToAlert(req.user, alert);

    if (alert.status === "resolved" || alert.status === "dismissed") {
      return res.status(409).json({ success: false, message: `Alert already ${alert.status}` });
    }

    alert.status = "acknowledged";
    alert.acknowledgedBy = req.user.userId;
    alert.acknowledgedAt = new Date();
    await alert.save();

    const io = req.app.get("io");
    if (io) {
      await alert.populate([
        {
          path: "sensor",
          select: "sensorId name location status batteryLevel firmwareVersion lastSeenAt",
        },
        {
          path: "reading",
          select: "waterLevelCm flowRateLpm rainfallMm temperatureC qualityScore capturedAt",
        },
      ]);

      io.to(`ward:${alert.wardNumber}`).emit("alert_updated", { alert });
      io.to("commissioner").emit("alert_updated", { alert });
      io.to(`ward:${alert.wardNumber}`).emit("alert:updated", { alert });
      io.to("commissioner").emit("alert:updated", { alert });
    }

    res.status(200).json({ success: true, data: { alert } });
  })
);

router.post(
  "/alerts/:alertId/dispatch",
  auth,
  engineerOnly,
  [
    param("alertId").isMongoId().withMessage("alertId must be a valid id"),
    body("escalationLevel").optional().isInt({ min: 0, max: 5 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const alert = await Alert.findById(req.params.alertId);
    if (!alert) {
      return res.status(404).json({ success: false, message: "Alert not found" });
    }

    ensureWardAccessToAlert(req.user, alert);

    if (alert.status === "resolved" || alert.status === "dismissed") {
      return res.status(409).json({ success: false, message: `Alert already ${alert.status}` });
    }

    alert.status = "in-progress";
    if (req.body.escalationLevel !== undefined) {
      alert.escalationLevel = req.body.escalationLevel;
    }
    if (!alert.acknowledgedAt) {
      alert.acknowledgedBy = req.user.userId;
      alert.acknowledgedAt = new Date();
    }
    await alert.save();

    const io = req.app.get("io");
    if (io) {
      await alert.populate([
        {
          path: "sensor",
          select: "sensorId name location status batteryLevel firmwareVersion lastSeenAt",
        },
        {
          path: "reading",
          select: "waterLevelCm flowRateLpm rainfallMm temperatureC qualityScore capturedAt",
        },
      ]);

      io.to(`ward:${alert.wardNumber}`).emit("alert_updated", { alert });
      io.to("commissioner").emit("alert_updated", { alert });
      io.to(`ward:${alert.wardNumber}`).emit("alert:updated", { alert });
      io.to("commissioner").emit("alert:updated", { alert });
    }

    res.status(200).json({ success: true, data: { alert } });
  })
);

router.post(
  "/alerts/:alertId/resolve",
  auth,
  engineerOnly,
  [
    param("alertId").isMongoId().withMessage("alertId must be a valid id"),
    body("resolutionNote").optional().isString().trim().isLength({ min: 3, max: 1000 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const alert = await Alert.findById(req.params.alertId);
    if (!alert) {
      return res.status(404).json({ success: false, message: "Alert not found" });
    }

    ensureWardAccessToAlert(req.user, alert);

    if (alert.status === "resolved") {
      return res.status(409).json({ success: false, message: "Alert already resolved" });
    }
    if (alert.status === "dismissed") {
      return res.status(409).json({ success: false, message: "Alert dismissed" });
    }

    alert.status = "resolved";
    alert.resolvedAt = new Date();
    await alert.save();

    const io = req.app.get("io");
    if (io) {
      await alert.populate([
        {
          path: "sensor",
          select: "sensorId name location status batteryLevel firmwareVersion lastSeenAt",
        },
        {
          path: "reading",
          select: "waterLevelCm flowRateLpm rainfallMm temperatureC qualityScore capturedAt",
        },
      ]);

      io.to(`ward:${alert.wardNumber}`).emit("alert_updated", { alert });
      io.to("commissioner").emit("alert_updated", { alert });
      io.to(`ward:${alert.wardNumber}`).emit("alert:updated", { alert });
      io.to("commissioner").emit("alert:updated", { alert });
    }

    res.status(200).json({ success: true, data: { alert } });
  })
);

router.get(
  "/alerts/statistics",
  auth,
  commissionerOnly,
  [query("from").optional().isISO8601().withMessage("from must be ISO8601"), query("to").optional().isISO8601().withMessage("to must be ISO8601"), validate],
  asyncHandler(async (req, res) => {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const to = req.query.to ? new Date(req.query.to) : new Date();

    const match = { createdAt: { $gte: from, $lte: to } };

    const [byStatus, bySeverity, byWard] = await Promise.all([
      Alert.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Alert.aggregate([{ $match: match }, { $group: { _id: "$severity", count: { $sum: 1 } } }]),
      Alert.aggregate([
        { $match: match },
        { $group: { _id: "$wardNumber", count: { $sum: 1 }, critical: { $sum: { $cond: [{ $eq: ["$severity", "critical"] }, 1, 0] } } } },
        { $sort: { count: -1 } },
        { $limit: 50 },
      ]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        range: { from, to },
        byStatus,
        bySeverity,
        byWard,
      },
    });
  })
);

module.exports = router;

