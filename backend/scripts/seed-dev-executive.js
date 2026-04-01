/**
 * Creates or resets a local Executive Engineer account.
 * Run: npm run seed:ee  (from backend folder)
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const path = require("path");
const mongoose = require("mongoose");

const { connectMongo } = require(path.join(__dirname, "..", "config", "db"));
const Engineer = require(path.join(__dirname, "..", "src", "models", "Engineer"));

const EE = {
  phone: "+919876543212",
  password: "Executive123",
  fullName: "Dev Executive Engineer",
  email: "dev.ee@tadis.local",
  employeeId: "EE001",
  role: "executive_engineer",
  assignedWards: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
};

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("Missing MONGO_URI in backend/.env");
    process.exit(1);
  }

  await connectMongo(uri);

  const removed = await Engineer.deleteMany({
    $or: [{ phone: EE.phone }, { employeeId: EE.employeeId }, { email: EE.email }],
  });
  if (removed.deletedCount > 0) {
    console.log("[seed] Removed", removed.deletedCount, "old executive row(s).");
  }

  await Engineer.create(EE);
  console.log("[seed] Created executive engineer.");

  console.log("");
  console.log("Use these on /login:");
  console.log("  Role:     executive_engineer");
  console.log("  Phone:    ", EE.phone);
  console.log("  Password: ", EE.password);
  console.log("");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("[seed] Failed:", e.message || e);
  process.exit(1);
});
