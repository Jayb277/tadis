/**
 * Creates or resets a verified local dev citizen for login testing (no OTP).
 * Run: npm run seed:citizen  (from backend folder)
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const path = require("path");
const mongoose = require("mongoose");

const { connectMongo } = require(path.join(__dirname, "..", "config", "db"));
const Citizen = require(path.join(__dirname, "..", "src", "models", "Citizen"));

const DEV = {
  fullName: "Dev Citizen",
  email: "dev.citizen@tadis.local",
  phone: "+919876543211",
  password: "CitizenLogin123",
  address: "123 Dev Street, Ward 1",
  wardNumber: 1,
  isVerified: true,
  isActive: true,
};

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("Missing MONGO_URI in backend/.env");
    process.exit(1);
  }

  await connectMongo(uri);

  const removed = await Citizen.deleteMany({
    $or: [{ phone: DEV.phone }, { email: DEV.email }],
  });
  if (removed.deletedCount > 0) {
    console.log("[seed] Removed", removed.deletedCount, "old dev citizen row(s).");
  }

  await Citizen.create(DEV);
  console.log("[seed] Created verified dev citizen.");

  console.log("");
  console.log("Use these on /login:");
  console.log("  Phone:    ", DEV.phone);
  console.log("  Password: ", DEV.password);
  console.log("  (After login you should land on /public/ward/" + DEV.wardNumber + ")");
  console.log("");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("[seed] Failed:", e.message || e);
  process.exit(1);
});
