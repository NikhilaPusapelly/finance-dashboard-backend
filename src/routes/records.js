const express = require("express");
const { body, param, query } = require("express-validator");
const { getDb } = require("../db/database");
const { authenticate, authorize } = require("../middleware/auth");
const { validate } = require("../middleware/errorHandler");
const { success, paginate, AppError } = require("../utils/helpers");

const router = express.Router();

router.use(authenticate);

// GET /api/records  - all roles can view; supports filtering + pagination
router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be 1-100"),
    query("type").optional().isIn(["income", "expense"]).withMessage("Type must be income or expense"),
    query("category").optional().trim().isLength({ max: 100 }).withMessage("Category must be under 100 characters"),
    query("from").optional().isISO8601().withMessage("from must be a valid date (YYYY-MM-DD)"),
    query("to").optional().isISO8601().withMessage("to must be a valid date (YYYY-MM-DD)"),
  ],
  validate,
  (req, res, next) => {
    try {
      const page   = parseInt(req.query.page  || 1);
      const limit  = parseInt(req.query.limit || 20);
      const offset = (page - 1) * limit;

      const { type, category, from, to } = req.query;

      // Build dynamic WHERE clause
      const conditions = ["deleted_at IS NULL"];
      const params = [];

      if (type)     { conditions.push("type = ?");     params.push(type); }
      if (category) { conditions.push("category = ?"); params.push(category); }
      if (from)     { conditions.push("date >= ?");    params.push(from); }
      if (to)       { conditions.push("date <= ?");    params.push(to); }

      const where = conditions.join(" AND ");
      const db = getDb();

      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM financial_records WHERE ${where}`).get(...params).cnt;
      const items = db.prepare(`
        SELECT r.*, u.name AS created_by_name
        FROM financial_records r
        JOIN users u ON u.id = r.created_by
        WHERE ${where}
        ORDER BY r.date DESC, r.created_at DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);

      success(res, paginate(items, total, page, limit));
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/records/:id
router.get(
  "/:id",
  [param("id").isInt().withMessage("Invalid record ID")],
  validate,
  (req, res, next) => {
    try {
      const record = getDb().prepare(`
        SELECT r.*, u.name AS created_by_name
        FROM financial_records r
        JOIN users u ON u.id = r.created_by
        WHERE r.id = ? AND r.deleted_at IS NULL
      `).get(req.params.id);

      if (!record) return next(new AppError("Record not found", 404));
      success(res, { record });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/records  - analyst and admin only
router.post(
  "/",
  authorize("analyst", "admin"),
  [
    body("amount").isFloat({ gt: 0 }).withMessage("Amount must be a positive number"),
    body("type").isIn(["income", "expense"]).withMessage("Type must be income or expense"),
    body("category").trim().notEmpty().withMessage("Category is required"),
    body("date").isISO8601().withMessage("Date must be valid (YYYY-MM-DD)"),
    body("notes").optional().trim(),
  ],
  validate,
  (req, res, next) => {
    try {
      const { amount, type, category, date, notes } = req.body;
      const db = getDb();

      const result = db.prepare(`
        INSERT INTO financial_records (amount, type, category, date, notes, created_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(amount, type, category.trim(), date, notes || null, req.user.id);

      const record = db.prepare("SELECT * FROM financial_records WHERE id = ?").get(result.lastInsertRowid);
      success(res, { record }, 201);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/records/:id  - analyst and admin only
router.put(
  "/:id",
  authorize("analyst", "admin"),
  [
    param("id").isInt().withMessage("Invalid record ID"),
    body("amount").optional().isFloat({ gt: 0 }).withMessage("Amount must be a positive number"),
    body("type").optional().isIn(["income", "expense"]).withMessage("Type must be income or expense"),
    body("category").optional().trim().notEmpty().withMessage("Category cannot be empty"),
    body("date").optional().isISO8601().withMessage("Date must be valid (YYYY-MM-DD)"),
    body("notes").optional().trim(),
  ],
  validate,
  (req, res, next) => {
    try {
      const db = getDb();
      const existing = db.prepare("SELECT * FROM financial_records WHERE id = ? AND deleted_at IS NULL").get(req.params.id);
      if (!existing) return next(new AppError("Record not found", 404));

      // Analysts can only edit their own records; admins can edit any
      if (req.user.role === "analyst" && existing.created_by !== req.user.id) {
        return next(new AppError("You can only edit records you created", 403));
      }

      const { amount, type, category, date, notes } = req.body;

      // Merge existing fields with provided updates
      const updated = {
        amount:   amount   !== undefined ? amount   : existing.amount,
        type:     type     !== undefined ? type     : existing.type,
        category: category !== undefined ? category.trim() : existing.category,
        date:     date     !== undefined ? date     : existing.date,
        notes:    notes    !== undefined ? notes    : existing.notes,
      };

      db.prepare(`
        UPDATE financial_records
        SET amount = ?, type = ?, category = ?, date = ?, notes = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(updated.amount, updated.type, updated.category, updated.date, updated.notes, req.params.id);

      const record = db.prepare("SELECT * FROM financial_records WHERE id = ?").get(req.params.id);
      success(res, { record });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/records/:id  - admin only (soft delete)
router.delete(
  "/:id",
  authorize("admin"),
  [param("id").isInt().withMessage("Invalid record ID")],
  validate,
  (req, res, next) => {
    try {
      const db = getDb();
      const record = db.prepare("SELECT id FROM financial_records WHERE id = ? AND deleted_at IS NULL").get(req.params.id);
      if (!record) return next(new AppError("Record not found", 404));

      db.prepare("UPDATE financial_records SET deleted_at = datetime('now') WHERE id = ?").run(req.params.id);
      success(res, { message: "Record deleted successfully" });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
