const COMMISSIONER_ROOM = "commissioner";

const populateAlertIfPossible = async (alert) => {
  if (!alert || typeof alert.populate !== "function") return alert;

  // Ensure client has enough data for map markers + alert detail rendering.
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

  return alert;
};

const emitNewAlert = async (io, alert) => {
  if (!io || !alert) return;
  const populated = await populateAlertIfPossible(alert);

  io.to(`ward:${populated.wardNumber}`).emit("new_alert", { alert: populated });
  io.to(COMMISSIONER_ROOM).emit("new_alert", { alert: populated });

  io.to(`ward:${populated.wardNumber}`).emit("alert:new", { alert: populated });
  io.to(COMMISSIONER_ROOM).emit("alert:new", { alert: populated });
};

const emitAlertUpdated = async (io, alert) => {
  if (!io || !alert) return;
  const populated = await populateAlertIfPossible(alert);

  io.to(`ward:${populated.wardNumber}`).emit("alert_updated", { alert: populated });
  io.to(COMMISSIONER_ROOM).emit("alert_updated", { alert: populated });

  io.to(`ward:${populated.wardNumber}`).emit("alert:updated", { alert: populated });
  io.to(COMMISSIONER_ROOM).emit("alert:updated", { alert: populated });
};

const emitStatsUpdate = (io, stats) => {
  if (!io) return;
  io.to(COMMISSIONER_ROOM).emit("stats:update", { stats });
};

module.exports = {
  COMMISSIONER_ROOM,
  emitNewAlert,
  emitAlertUpdated,
  emitStatsUpdate,
};

