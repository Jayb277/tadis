const mongoose = require("mongoose");

const alertSchema = new mongoose.Schema(
  {
    sensor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sensor",
      required: true,
      index: true,
    },
    reading: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reading",
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 1000,
    },
    category: {
      type: String,
      enum: ["flood-risk", "sensor-fault", "blockage", "maintenance", "other"],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      required: true,
      index: true,
    },
    wardNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 999,
      index: true,
    },
    status: {
      type: String,
      enum: ["open", "acknowledged", "in-progress", "resolved", "dismissed"],
      default: "open",
      index: true,
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Engineer",
    },
    acknowledgedAt: {
      type: Date,
    },
    dispatchedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Engineer",
    },
    dispatchedAt: {
      type: Date,
    },
    assignedJeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Engineer",
    },
    resolvedAt: {
      type: Date,
    },
    escalationLevel: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

alertSchema.index({ status: 1, severity: 1, wardNumber: 1, createdAt: -1 });
alertSchema.index({ sensor: 1, createdAt: -1 });

module.exports = mongoose.model("Alert", alertSchema);

