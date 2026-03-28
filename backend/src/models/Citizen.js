const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const citizenSchema = new mongoose.Schema(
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
      trim: true,
      match: [/^\+?[0-9\- ]{7,20}$/, "Invalid phone number format"],
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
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
      index: true,
    },
    notificationPreferences: {
      sms: {
        type: Boolean,
        default: false,
      },
      email: {
        type: Boolean,
        default: true,
      },
      push: {
        type: Boolean,
        default: false,
      },
    },
    isVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    otp: {
      codeHash: {
        type: String,
        select: false,
      },
      expiresAt: {
        type: Date,
      },
      lastSentAt: {
        type: Date,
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

citizenSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password")) {
    return next();
  }

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  return next();
});

citizenSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

citizenSchema.methods.compareOtp = function compareOtp(candidateOtp) {
  if (!this.otp?.codeHash) {
    return false;
  }
  return bcrypt.compare(String(candidateOtp), this.otp.codeHash);
};

citizenSchema.index({ wardNumber: 1, isActive: 1 });

module.exports = mongoose.model("Citizen", citizenSchema);

