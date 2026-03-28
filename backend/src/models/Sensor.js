const mongoose = require("mongoose");

const sensorSchema = new mongoose.Schema(
  {
    sensorId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 40,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    location: {
      address: {
        type: String,
        required: true,
        trim: true,
        maxlength: 250,
      },
      wardNumber: {
        type: Number,
        required: true,
        min: 1,
        max: 999,
      },
      coordinates: {
        lat: {
          type: Number,
          required: true,
          min: -90,
          max: 90,
        },
        lng: {
          type: Number,
          required: true,
          min: -180,
          max: 180,
        },
      },
    },
    installationDate: {
      type: Date,
      required: true,
      validate: {
        validator: (value) => value <= new Date(),
        message: "Installation date cannot be in the future",
      },
    },
    status: {
      type: String,
      enum: ["active", "inactive", "maintenance", "faulty"],
      default: "active",
      index: true,
    },
    batteryLevel: {
      type: Number,
      min: 0,
      max: 100,
      default: 100,
    },
    firmwareVersion: {
      type: String,
      trim: true,
      maxlength: 30,
      default: "1.0.0",
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

sensorSchema.index({ "location.wardNumber": 1, status: 1 });
sensorSchema.index({ "location.coordinates.lat": 1, "location.coordinates.lng": 1 });

module.exports = mongoose.model("Sensor", sensorSchema);

