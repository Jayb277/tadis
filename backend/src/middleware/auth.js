const jwt = require("jsonwebtoken");

// Verifies bearer token and attaches decoded payload to req.user.
const auth = (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      const error = new Error("Unauthorized: Missing or invalid bearer token");
      error.statusCode = 401;
      throw error;
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      const error = new Error("Server misconfiguration: JWT secret not set");
      error.statusCode = 500;
      throw error;
    }

    const decoded = jwt.verify(token, secret);
    req.user = decoded;

    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      error.statusCode = 401;
      error.message = "Unauthorized: Token expired";
    } else if (error.name === "JsonWebTokenError") {
      error.statusCode = 401;
      error.message = "Unauthorized: Invalid token";
    }

    if (!error.statusCode) {
      error.statusCode = 401;
    }

    next(error);
  }
};

module.exports = auth;

