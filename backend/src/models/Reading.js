const mongoose = require("mongoose");

const readingSchema = new mongoose.Schema(
  {
    sensor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sensor",
      required: true,
      index: true,
    },
    waterLevelCm: {
      type: Number,
      required: true,
      min: 0,
      max: 2000,
    },
    flowRateLpm: {
      type: Number,
      min: 0,
      max: 100000,
      default: 0,
    },
    rainfallMm: {
      type: Number,
      min: 0,
      max: 1000,
      default: 0,
    },
    temperatureC: {
      type: Number,
      min: -50,
      max: 80,
    },
    qualityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 100,
    },
    capturedAt: {
      type: Date,
      required: true,
      index: true,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    source: {
      type: String,
      enum: ["sensor", "manual", "simulated"],
      default: "sensor",
      index: true,
    },
    isAnomaly: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

readingSchema.index({ sensor: 1, capturedAt: -1 });
readingSchema.index({ capturedAt: -1, isAnomaly: 1 });

module.exports = mongoose.model("Reading", readingSchema);

