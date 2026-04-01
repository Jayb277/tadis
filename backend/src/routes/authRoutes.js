const express = require("express");
const jwt = require("jsonwebtoken");
const { body } = require("express-validator");

const Engineer = require("../models/Engineer");
const Citizen = require("../models/Citizen");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
const ROLE_ALIASES = {
  engineer: "junior_engineer",
  junior_engineer: "junior_engineer",
  executive_engineer: "executive_engineer",
  commissioner: "commissioner",
  admin: "admin",
};

const normalizeRole = (role) => ROLE_ALIASES[String(role || "").trim().toLowerCase()] || null;

const signJwtForUser = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const error = new Error("Server misconfiguration: JWT secret not set");
    error.statusCode = 500;
    throw error;
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || "1d";

  const payload = {
    userId: String(user._id),
    role: user.role || "citizen",
    wardNumber: user.wardNumber,
    assignedWards: user.assignedWards,
  };

  return jwt.sign(payload, secret, { expiresIn });
};

router.post(
  "/auth/login",
  [
    body("phone").isString().trim().notEmpty().withMessage("phone is required"),
    body("password").isString().isLength({ min: 8 }).withMessage("password must be at least 8 characters"),
    body("requestedRole").optional().isString().trim().notEmpty().withMessage("requestedRole must be a string"),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const { phone, password } = req.body;
    const requestedRole = normalizeRole(req.body.requestedRole);

    const engineer = await Engineer.findOne({ phone: phone.trim() }).select("+password");
    if (engineer && engineer.isActive !== false) {
      const actualRole = normalizeRole(engineer.role) || "junior_engineer";
      if (requestedRole && requestedRole !== actualRole) {
        return res.status(403).json({ success: false, message: `This account does not have ${requestedRole} access` });
      }

      const ok = await engineer.comparePassword(password);
      if (!ok) {
        return res.status(401).json({ success: false, message: "Invalid credentials" });
      }

      engineer.lastLoginAt = new Date();
      await engineer.save();

      const token = signJwtForUser({ ...engineer.toObject(), role: actualRole });
      return res.status(200).json({
        success: true,
        data: {
          token,
          user: {
            id: String(engineer._id),
            role: actualRole,
            fullName: engineer.fullName,
            email: engineer.email,
            phone: engineer.phone,
            assignedWards: engineer.assignedWards,
          },
        },
      });
    }

    const citizen = await Citizen.findOne({ phone: phone.trim() }).select("+password");
    if (!citizen || citizen.isActive === false) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const ok = await citizen.comparePassword(password);
    if (!ok) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    if (!citizen.isVerified) {
      return res.status(403).json({ success: false, message: "Account not verified" });
    }

    citizen.lastLoginAt = new Date();
    await citizen.save();

    const token = signJwtForUser({ ...citizen.toObject(), role: "citizen" });
    return res.status(200).json({
      success: true,
      data: {
        token,
        user: {
          id: String(citizen._id),
          role: "citizen",
          fullName: citizen.fullName,
          email: citizen.email,
          phone: citizen.phone,
          wardNumber: citizen.wardNumber,
        },
      },
    });
  })
);

router.post(
  "/auth/verify",
  auth,
  asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: { user: req.user } });
  })
);

module.exports = router;

