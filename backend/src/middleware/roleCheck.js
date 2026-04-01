const ensureAuthenticated = (req) => {
  if (!req.user) {
    const error = new Error("Unauthorized: Authentication required");
    error.statusCode = 401;
    throw error;
  }
};

const hasRole = (user, acceptedRoles) => acceptedRoles.includes(user.role);
const ENGINEER_ROLES = ["junior_engineer", "executive_engineer", "engineer", "commissioner", "admin"];

// Engineer routes are accessible by engineer-level roles and above.
const engineerOnly = (req, _res, next) => {
  try {
    ensureAuthenticated(req);

    if (!hasRole(req.user, ENGINEER_ROLES)) {
      const error = new Error("Forbidden: Engineer access required");
      error.statusCode = 403;
      throw error;
    }

    next();
  } catch (error) {
    next(error);
  }
};

const commissionerOnly = (req, _res, next) => {
  try {
    ensureAuthenticated(req);

    if (!hasRole(req.user, ["commissioner", "admin"])) {
      const error = new Error("Forbidden: Commissioner access required");
      error.statusCode = 403;
      throw error;
    }

    next();
  } catch (error) {
    next(error);
  }
};

const wardMatch = (req, _res, next) => {
  try {
    ensureAuthenticated(req);

    if (req.user.role === "admin" || req.user.role === "commissioner") {
      return next();
    }

    const wardCandidate =
      req.params.wardNumber ??
      req.body.wardNumber ??
      req.query.wardNumber ??
      req.user.wardNumber;

    const requestedWard = Number(wardCandidate);
    if (!Number.isFinite(requestedWard)) {
      const error = new Error("Bad request: wardNumber is required");
      error.statusCode = 400;
      throw error;
    }

    const assignedWards = Array.isArray(req.user.assignedWards) ? req.user.assignedWards : [];
    const hasWardAccess = assignedWards.includes(requestedWard) || req.user.wardNumber === requestedWard;

    if (!hasWardAccess) {
      const error = new Error("Forbidden: You do not have access to this ward");
      error.statusCode = 403;
      throw error;
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  engineerOnly,
  commissionerOnly,
  wardMatch,
  ENGINEER_ROLES,
};

