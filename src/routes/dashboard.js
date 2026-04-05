const express = require("express");
const { query } = require("express-validator");
const { getDb } = require("../db/database");
const { authenticate, authorize } = require("../middleware/auth");
const { validate } = require("../middleware/errorHandler");
const { success } = require("../utils/helpers");

const router = express.Router();

// All dashboard routes require login; analysts and admins can access
router.use(authenticate, authorize("analyst", "admin"));

// GET /api/dashboard/summary  - total income, expenses, net balance
router.get("/summary", (req, res, next) => {
  try {
    const db = getDb();
    const base = "FROM financial_records WHERE deleted_at IS NULL";

    const totals = db.prepare(`
      SELECT
        SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expenses,
        COUNT(*) AS total_records
      ${base}
    `).get();

    totals.net_balance    = (totals.total_income  || 0) - (totals.total_expenses || 0);
    totals.total_income   = totals.total_income   || 0;
    totals.total_expenses = totals.total_expenses || 0;

    success(res, { summary: totals });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/by-category  - totals grouped by category
router.get("/by-category", (req, res, next) => {
  try {
    const rows = getDb().prepare(`
      SELECT
        category,
        type,
        SUM(amount)  AS total,
        COUNT(*)     AS count
      FROM financial_records
      WHERE deleted_at IS NULL
      GROUP BY category, type
      ORDER BY total DESC
    `).all();

    success(res, { by_category: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/monthly-trends  - monthly income vs expense
// Optional query: ?year=2025
router.get(
  "/monthly-trends",
  [query("year").optional().isInt({ min: 2000, max: 2100 }).withMessage("Year must be valid")],
  validate,
  (req, res, next) => {
    try {
      const year = req.query.year || new Date().getFullYear();

      const rows = getDb().prepare(`
        SELECT
          strftime('%Y-%m', date) AS month,
          SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS income,
          SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expenses
        FROM financial_records
        WHERE deleted_at IS NULL
          AND strftime('%Y', date) = ?
        GROUP BY month
        ORDER BY month ASC
      `).all(String(year));

      // Fill in missing months with 0s so frontend charts always get 12 data points
      const allMonths = Array.from({ length: 12 }, (_, i) => {
        const m = String(i + 1).padStart(2, "0");
        return `${year}-${m}`;
      });

      const filled = allMonths.map((month) => {
        const found = rows.find((r) => r.month === month);
        return found || { month, income: 0, expenses: 0 };
      });

      success(res, { year, monthly_trends: filled });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/dashboard/recent  - last N transactions
// Optional query: ?limit=10
router.get(
  "/recent",
  [query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be 1-50")],
  validate,
  (req, res, next) => {
    try {
      const limit = parseInt(req.query.limit || 10);
      const recent = getDb().prepare(`
        SELECT r.*, u.name AS created_by_name
        FROM financial_records r
        JOIN users u ON u.id = r.created_by
        WHERE r.deleted_at IS NULL
        ORDER BY r.date DESC, r.created_at DESC
        LIMIT ?
      `).all(limit);

      success(res, { recent });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/dashboard/overview  - everything in one call (for dashboard page load)
router.get("/overview", (req, res, next) => {
  try {
    const db = getDb();
    const year = new Date().getFullYear();

    const summary = db.prepare(`
      SELECT
        SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expenses,
        COUNT(*) AS total_records
      FROM financial_records WHERE deleted_at IS NULL
    `).get();
    summary.net_balance = (summary.total_income || 0) - (summary.total_expenses || 0);

    const by_category = db.prepare(`
      SELECT category, type, SUM(amount) AS total, COUNT(*) AS count
      FROM financial_records
      WHERE deleted_at IS NULL
      GROUP BY category, type
      ORDER BY total DESC
    `).all();

    const monthly_trends = db.prepare(`
      SELECT
        strftime('%Y-%m', date) AS month,
        SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expenses
      FROM financial_records
      WHERE deleted_at IS NULL AND strftime('%Y', date) = ?
      GROUP BY month ORDER BY month ASC
    `).all(String(year));

    const recent = db.prepare(`
      SELECT r.*, u.name AS created_by_name
      FROM financial_records r JOIN users u ON u.id = r.created_by
      WHERE r.deleted_at IS NULL
      ORDER BY r.date DESC LIMIT 5
    `).all();

    success(res, { summary, by_category, monthly_trends, recent });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
