const express = require("express");

const Sensor = require("../models/Sensor");
const Alert = require("../models/Alert");
const Reading = require("../models/Reading");
const auth = require("../middleware/auth");
const { engineerOnly } = require("../middleware/roleCheck");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

const ACTIVE_ALERT_STATUSES = ["open", "acknowledged", "in-progress"];
const WARD_AREA_NAMES = {
  1: "Teynampet",
  2: "Nungambakkam",
  3: "Adyar",
  4: "Mylapore",
  5: "Velachery",
  6: "Anna Nagar",
  7: "Egmore",
  8: "Alandur",
  9: "Perambur",
  10: "Kodambakkam",
  11: "Guindy",
  12: "Royapuram",
  13: "Ambattur",
  14: "Porur",
  15: "Thiruvanmiyur",
};

const statusFromLevel = (waterLevel) => {
  if (waterLevel >= 45) return "critical";
  if (waterLevel >= 30) return "warning";
  return "normal";
};

const getAllowedWards = (user) => {
  if (["executive_engineer", "commissioner", "admin"].includes(user.role)) return null;
  const wards = Array.isArray(user.assignedWards) ? user.assignedWards : [];
  return wards.length > 0 ? wards : [];
};

router.get(
  "/dashboard/unified",
  auth,
  engineerOnly,
  asyncHandler(async (req, res) => {
    const allowedWards = getAllowedWards(req.user);
    const wardFilter = allowedWards === null ? {} : { "location.wardNumber": { $in: allowedWards } };

    const sensors = await Sensor.find(wardFilter).select("sensorId name status location lastSeenAt");
    const sensorIds = sensors.map((s) => s._id);

    const latestReadingsAgg = await Reading.aggregate([
      { $match: { sensor: { $in: sensorIds } } },
      { $sort: { capturedAt: -1 } },
      { $group: { _id: "$sensor", doc: { $first: "$$ROOT" } } },
    ]);
    const latestBySensor = latestReadingsAgg.reduce((acc, row) => {
      acc[String(row._id)] = row.doc;
      return acc;
    }, {});

    const alertFilter = {
      status: { $in: ACTIVE_ALERT_STATUSES },
      ...(allowedWards === null ? {} : { wardNumber: { $in: allowedWards } }),
    };
    const alerts = await Alert.find(alertFilter)
      .sort({ createdAt: -1 })
      .limit(300)
      .populate({ path: "sensor", select: "sensorId name location status lastSeenAt" })
      .populate({ path: "reading", select: "waterLevelCm flowRateLpm capturedAt" })
      .populate({ path: "assignedJeId", select: "fullName employeeId role" });

    const wardSummaryMap = new Map();
    for (const sensor of sensors) {
      const ward = Number(sensor.location?.wardNumber);
      if (!Number.isFinite(ward)) continue;
      const reading = latestBySensor[String(sensor._id)];
      const waterLevel = Number(reading?.waterLevelCm || 0);
      const flowRate = Number(reading?.flowRateLpm || 0);

      if (!wardSummaryMap.has(ward)) {
        wardSummaryMap.set(ward, {
          ward,
          area: WARD_AREA_NAMES[ward] || `Ward ${ward}`,
          waterLevel: 0,
          flowRate: 0,
          status: "normal",
          activeAlertCount: 0,
          sensorsOnline: false,
          points: [],
        });
      }

      const row = wardSummaryMap.get(ward);
      row.waterLevel = Math.max(row.waterLevel, waterLevel);
      row.flowRate += flowRate;
      row.sensorsOnline = row.sensorsOnline || sensor.status === "active";
      row.points.push({
        sensorId: sensor.sensorId,
        pointName: sensor.name,
        address: sensor.location?.address,
        waterLevelCm: waterLevel,
        flowRateLpm: flowRate,
        sensorStatus: sensor.status === "active" ? "online" : "offline",
        lastUpdated: reading?.capturedAt || sensor.lastSeenAt,
      });
    }

    const alertsByWard = alerts.reduce((acc, alert) => {
      const ward = Number(alert.wardNumber);
      acc[ward] = (acc[ward] || 0) + 1;
      return acc;
    }, {});

    const wards = Array.from(wardSummaryMap.values())
      .map((row) => {
        row.activeAlertCount = alertsByWard[row.ward] || 0;
        row.status = statusFromLevel(row.waterLevel);
        row.flowRate = Number(row.flowRate.toFixed(2));
        return row;
      })
      .sort((a, b) => a.ward - b.ward);

    const stats = {
      totalActive: alerts.length,
      criticalCount: wards.filter((w) => w.status === "critical").length,
      warningCount: wards.filter((w) => w.status === "warning").length,
      normalCount: wards.filter((w) => w.status === "normal").length,
    };

    res.status(200).json({
      success: true,
      data: {
        wards,
        alerts,
        stats,
      },
    });
  })
);

module.exports = router;
