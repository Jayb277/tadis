/**
 * Creates or resets a local dev engineer for login testing.
 * Run: npm run seed:dev  (from backend folder)
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const path = require("path");
const mongoose = require("mongoose");

const { connectMongo } = require(path.join(__dirname, "..", "config", "db"));
const Engineer = require(path.join(__dirname, "..", "src", "models", "Engineer"));

const DEV = {
  phone: "+919876543210",
  password: "DevLogin123",
  fullName: "Dev Engineer",
  email: "dev.engineer@tadis.local",
  employeeId: "DEV001",
  role: "engineer",
  assignedWards: [1, 2, 3],
};

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("Missing MONGO_URI in backend/.env");
    process.exit(1);
  }

  await connectMongo(uri);

  const removed = await Engineer.deleteMany({
    $or: [{ phone: DEV.phone }, { employeeId: DEV.employeeId }, { email: DEV.email }],
  });
  if (removed.deletedCount > 0) {
    console.log("[seed] Removed", removed.deletedCount, "old dev engineer row(s) (invalid or stale schema).");
  }

  await Engineer.create(DEV);
  console.log("[seed] Created dev engineer.");

  console.log("");
  console.log("Use these on /login:");
  console.log("  Phone:    ", DEV.phone);
  console.log("  Password: ", DEV.password);
  console.log("");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("[seed] Failed:", e.message || e);
  process.exit(1);
});
