const express = require("express");
const bcrypt = require("bcryptjs");
const { body, param } = require("express-validator");
const { getDb } = require("../db/database");
const { authenticate, authorize } = require("../middleware/auth");
const { validate } = require("../middleware/errorHandler");
const { success, AppError, paginate } = require("../utils/helpers");
const router = express.Router();

// All user management is admin-only
router.use(authenticate, authorize("admin"));

// GET /api/users  - list all users
router.get("/", (req, res, next) => {
  try {
    const page   = parseInt(req.query.page  || 1);
    const limit  = parseInt(req.query.limit || 10);
    const offset = (page - 1) * limit;
    const db = getDb();

    const total = db.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
    const users = db.prepare(
      "SELECT id, name, email, role, status, created_at FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?"
    ).all(limit, offset);

    success(res, paginate(users, total, page, limit));
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id
router.get(
  "/:id",
  [param("id").isInt().withMessage("Invalid user ID")],
  validate,
  (req, res, next) => {
    try {
      const user = getDb()
        .prepare("SELECT id, name, email, role, status, created_at FROM users WHERE id = ?")
        .get(req.params.id);
      if (!user) return next(new AppError("User not found", 404));
      success(res, { user });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/users/:id/role  - change role
router.patch(
  "/:id/role",
  [
    param("id").isInt().withMessage("Invalid user ID"),
    body("role").isIn(["viewer", "analyst", "admin"]).withMessage("Invalid role"),
  ],
  validate,
  (req, res, next) => {
    try {
      const db = getDb();
      const user = db.prepare("SELECT id FROM users WHERE id = ?").get(req.params.id);
if (!user) return next(new AppError("User not found", 404));

if (parseInt(req.params.id) === req.user.id) {
  return next(new AppError("Cannot change your own role", 400));
}

db.prepare("UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?")
        .run(req.body.role, req.params.id);

      const updated = db
        .prepare("SELECT id, name, email, role, status FROM users WHERE id = ?")
        .get(req.params.id);
      success(res, { user: updated });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/users/:id/status  - activate or deactivate
router.patch(
  "/:id/status",
  [
    param("id").isInt().withMessage("Invalid user ID"),
    body("status").isIn(["active", "inactive"]).withMessage("Status must be active or inactive"),
  ],
  validate,
  (req, res, next) => {
    try {
      const db = getDb();
      if (parseInt(req.params.id) === req.user.id) {
        return next(new AppError("Cannot change your own status", 400));
      }
      const user = db.prepare("SELECT id FROM users WHERE id = ?").get(req.params.id);
      if (!user) return next(new AppError("User not found", 404));

      db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?")
        .run(req.body.status, req.params.id);

      const updated = db
        .prepare("SELECT id, name, email, role, status FROM users WHERE id = ?")
        .get(req.params.id);
      success(res, { user: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
