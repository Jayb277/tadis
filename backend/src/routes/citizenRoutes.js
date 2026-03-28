const express = require("express");
const bcrypt = require("bcryptjs");
const { body, param } = require("express-validator");

const Citizen = require("../models/Citizen");
const Alert = require("../models/Alert");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

router.post(
  "/citizen/register",
  [
    body("fullName").isString().trim().isLength({ min: 3, max: 120 }),
    body("email").isEmail().normalizeEmail(),
    body("phone").optional().isString().trim().matches(/^\+?[0-9\- ]{7,20}$/),
    body("password").isString().isLength({ min: 8 }),
    body("address").isString().trim().isLength({ min: 3, max: 250 }),
    body("wardNumber").isInt({ min: 1, max: 999 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const { fullName, email, phone, password, address, wardNumber } = req.body;

    const existing = await Citizen.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }

    const otp = generateOtp();
    const otpHash = await bcrypt.hash(String(otp), 10);

    const citizen = await Citizen.create({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      phone: phone ? phone.trim() : undefined,
      password,
      address: address.trim(),
      wardNumber: Number(wardNumber),
      isVerified: false,
      otp: {
        codeHash: otpHash,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        lastSentAt: new Date(),
      },
    });

    // NOTE: In production, send OTP via SMS/email provider.
    const otpDebug = process.env.NODE_ENV !== "production" ? otp : undefined;

    res.status(201).json({
      success: true,
      data: {
        citizenId: String(citizen._id),
        message: "Registration started. Verify OTP to activate account.",
        ...(otpDebug ? { otp: otpDebug } : {}),
      },
    });
  })
);

router.post(
  "/citizen/verify",
  [
    body("email").optional().isEmail().normalizeEmail(),
    body("phone").optional().isString().trim().matches(/^\+?[0-9\- ]{7,20}$/),
    body("otp").isString().trim().isLength({ min: 4, max: 8 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const email = req.body.email ? req.body.email.toLowerCase().trim() : null;
    const phone = req.body.phone ? req.body.phone.trim() : null;
    if (!email && !phone) {
      return res.status(422).json({ success: false, message: "email or phone is required" });
    }

    const citizen = await Citizen.findOne(email ? { email } : { phone }).select("+otp.codeHash");
    if (!citizen) {
      return res.status(404).json({ success: false, message: "Citizen not found" });
    }

    if (citizen.isActive === false) {
      return res.status(403).json({ success: false, message: "Account disabled" });
    }

    if (citizen.isVerified) {
      return res.status(200).json({ success: true, data: { message: "Already verified" } });
    }

    if (!citizen.otp?.expiresAt || citizen.otp.expiresAt < new Date()) {
      return res.status(410).json({ success: false, message: "OTP expired. Please register again." });
    }

    const ok = await citizen.compareOtp(req.body.otp);
    if (!ok) {
      return res.status(400).json({ success: false, message: "Invalid OTP" });
    }

    citizen.isVerified = true;
    citizen.otp = undefined;
    await citizen.save();

    res.status(200).json({ success: true, data: { message: "Account verified" } });
  })
);

router.get(
  "/citizen/alerts/:ward",
  [param("ward").isInt({ min: 1, max: 999 }).withMessage("ward must be a positive integer"), validate],
  asyncHandler(async (req, res) => {
    const ward = Number(req.params.ward);
    const alerts = await Alert.find({
      wardNumber: ward,
      status: { $in: ["open", "acknowledged", "in-progress"] },
    })
      .sort({ createdAt: -1 })
      .limit(200);

    res.status(200).json({ success: true, data: { wardNumber: ward, alerts } });
  })
);

module.exports = router;

