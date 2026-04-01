const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const engineerSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email format"],
      index: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      match: [/^\+?[0-9\- ]{7,20}$/, "Invalid phone number format"],
    },
    employeeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 30,
      index: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    role: {
      type: String,
      enum: ["junior_engineer", "executive_engineer", "engineer", "commissioner", "admin"],
      default: "engineer",
      index: true,
    },
    assignedWards: {
      type: [Number],
      default: [],
      validate: {
        validator: (wards) => wards.every((ward) => Number.isInteger(ward) && ward > 0),
        message: "Assigned wards must contain positive integers",
      },
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

engineerSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password")) {
    return next();
  }

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  return next();
});

engineerSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

engineerSchema.index({ role: 1, isActive: 1 });

module.exports = mongoose.model("Engineer", engineerSchema);

