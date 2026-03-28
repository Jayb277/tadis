const { validationResult } = require("express-validator");

// Returns 422 JSON for express-validator errors.
const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  return res.status(422).json({
    success: false,
    message: "Validation error",
    details: result.array({ onlyFirstError: true }),
  });
};

module.exports = validate;

