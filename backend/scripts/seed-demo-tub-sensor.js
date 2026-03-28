/**
 * One sensor for home tub demos — matches esp32-example SENSOR_ID "SEN-001" and dev engineer wards.
 * Run: npm run seed:demo-sensor
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const path = require("path");
const mongoose = require("mongoose");

const { connectMongo } = require(path.join(__dirname, "..", "config", "db"));
const Sensor = require(path.join(__dirname, "..", "src", "models", "Sensor"));

const DEMO = {
  sensorId: "SEN-001",
  name: "Home tub demo sensor",
  location: {
    address: "Home demo tub",
    wardNumber: 1,
    coordinates: { lat: 12.9716, lng: 77.5946 },
  },
  installationDate: new Date(),
  status: "active",
};

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("Missing MONGO_URI in backend/.env");
    process.exit(1);
  }

  await connectMongo(uri);

  await Sensor.findOneAndUpdate(
    { sensorId: DEMO.sensorId },
    { $set: DEMO },
    { upsert: true, new: true, runValidators: true },
  );

  console.log("[seed] Demo sensor ready:", DEMO.sensorId, "ward", DEMO.location.wardNumber);
  console.log("POST readings to: POST /api/sensors/reading with JSON body:");
  console.log(JSON.stringify({ sensorId: DEMO.sensorId, waterLevelCm: 85, flowRateLpm: 0 }, null, 2));
  console.log("");
  console.log("Water level vs alert severity (see alertService):");
  console.log("  50–99 cm → medium, 100–149 → high, 150+ → critical");
  console.log("");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("[seed] Failed:", e.message || e);
  process.exit(1);
});
