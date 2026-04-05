const jwt = require("jsonwebtoken");
const { getDb } = require("../db/database");
const { AppError } = require("../utils/helpers");

const JWT_SECRET = process.env.JWT_SECRET || "finance_dashboard_secret_key_change_in_prod";

// Verifies JWT and attaches user to req.user
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("No token provided", 401));
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = getDb()
      .prepare("SELECT id, name, email, role, status FROM users WHERE id = ?")
      .get(decoded.userId);

    if (!user) return next(new AppError("User not found", 401));
    if (user.status === "inactive") return next(new AppError("Account is inactive", 403));

    req.user = user;
    next();
  } catch (err) {
    next(new AppError("Invalid or expired token", 401));
  }
}

// Role-based access control: authorize("admin") or authorize("admin","analyst")
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(`Access denied. Required role: ${roles.join(" or ")}`, 403)
      );
    }
    next();
  };
}

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "24h" });
}

module.exports = { authenticate, authorize, signToken };
