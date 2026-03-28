const express = require("express");
const { query } = require("express-validator");

const Sensor = require("../models/Sensor");
const Reading = require("../models/Reading");
const Alert = require("../models/Alert");
const auth = require("../middleware/auth");
const { commissionerOnly } = require("../middleware/roleCheck");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get(
  "/commissioner/dashboard",
  auth,
  commissionerOnly,
  asyncHandler(async (_req, res) => {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [sensorCounts, alertCounts, alertsByWard, alertsBySeverity, readings24h, latestAlerts] = await Promise.all([
      Sensor.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Alert.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Alert.aggregate([
        { $match: { status: { $in: ["open", "acknowledged", "in-progress"] } } },
        { $group: { _id: "$wardNumber", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 50 },
      ]),
      Alert.aggregate([{ $group: { _id: "$severity", count: { $sum: 1 } } }]),
      Reading.countDocuments({ capturedAt: { $gte: since24h } }),
      Alert.find({}).sort({ createdAt: -1 }).limit(20),
    ]);

    const mapCounts = (rows) =>
      rows.reduce((acc, r) => {
        acc[r._id] = r.count;
        return acc;
      }, {});

    res.status(200).json({
      success: true,
      data: {
        sensors: mapCounts(sensorCounts),
        alerts: mapCounts(alertCounts),
        alertsByWard,
        alertsBySeverity,
        readingsLast24h: readings24h,
        latestAlerts,
      },
    });
  })
);

router.get(
  "/commissioner/alerts",
  auth,
  commissionerOnly,
  [
    query("ward").optional().isInt({ min: 1, max: 999 }),
    query("status").optional().isIn(["open", "acknowledged", "in-progress", "resolved", "dismissed"]),
    query("severity").optional().isIn(["low", "medium", "high", "critical"]),
    query("category").optional().isIn(["flood-risk", "sensor-fault", "blockage", "maintenance", "other"]),
    query("from").optional().isISO8601(),
    query("to").optional().isISO8601(),
    query("limit").optional().isInt({ min: 1, max: 500 }),
    query("offset").optional().isInt({ min: 0, max: 100000 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.ward) filter.wardNumber = Number(req.query.ward);
    if (req.query.status) filter.status = req.query.status;
    if (req.query.severity) filter.severity = req.query.severity;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
    }

    const limit = req.query.limit ? Number(req.query.limit) : 100;
    const offset = req.query.offset ? Number(req.query.offset) : 0;

    const [items, total] = await Promise.all([
      Alert.find(filter).sort({ createdAt: -1 }).skip(offset).limit(limit),
      Alert.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        total,
        limit,
        offset,
        items,
      },
    });
  })
);

router.get(
  "/commissioner/reports/daily",
  auth,
  commissionerOnly,
  [query("date").optional().isISO8601().withMessage("date must be ISO8601 (YYYY-MM-DD)"), validate],
  asyncHandler(async (req, res) => {
    const base = req.query.date ? new Date(req.query.date) : new Date();
    const dayStart = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, 0));
    const dayEnd = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 23, 59, 59, 999));

    const match = { createdAt: { $gte: dayStart, $lte: dayEnd } };

    const [alerts, byWard, byStatus, bySeverity, readings] = await Promise.all([
      Alert.find(match).sort({ createdAt: -1 }).limit(200),
      Alert.aggregate([{ $match: match }, { $group: { _id: "$wardNumber", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Alert.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Alert.aggregate([{ $match: match }, { $group: { _id: "$severity", count: { $sum: 1 } } }]),
      Reading.countDocuments({ capturedAt: { $gte: dayStart, $lte: dayEnd } }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        date: dayStart.toISOString().slice(0, 10),
        alerts,
        alertsByWard: byWard,
        alertsByStatus: byStatus,
        alertsBySeverity: bySeverity,
        readingsCount: readings,
      },
    });
  })
);

module.exports = router;

