const express = require("express");         
const bcrypt = require("bcryptjs");          
const { body } = require("express-validator"); 
const { getDb } = require("../db/database"); 
const { signToken, authenticate } = require("../middleware/auth"); 
const { validate } = require("../middleware/errorHandler"); 
const { success, AppError } = require("../utils/helpers"); 

const router = express.Router();

// POST /api/auth/register
router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  ],
  validate,
  (req, res, next) => {
    try {
      const { name, email, password } = req.body;
      const role = "viewer"; // all new users start as viewer; admins can promote via PATCH /users/:id/role
      const db = getDb();

      const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (existing) return next(new AppError("Email already registered", 409));

      const hash = bcrypt.hashSync(password, 10);
      const result = db
        .prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)")
        .run(name, email, hash, role);

      const user = db
        .prepare("SELECT id, name, email, role, status, created_at FROM users WHERE id = ?")
        .get(result.lastInsertRowid);

      const token = signToken(user.id);
      success(res, { user, token }, 201);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/login
router.post(
  "/login",
  [
    body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  validate,
  (req, res, next) => {
    try {
      const { email, password } = req.body;
      const db = getDb();

      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!user || !bcrypt.compareSync(password, user.password)) {
        return next(new AppError("Invalid email or password", 401));
      }
      if (user.status === "inactive") {
        return next(new AppError("Account is inactive", 403));
      }

      const token = signToken(user.id);
      const { password: _, ...userWithoutPassword } = user;
      success(res, { user: userWithoutPassword, token });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/auth/me  (requires auth - used by frontend to restore session)
router.get("/me", authenticate, (req, res) => {
  success(res, { user: req.user });
});

module.exports = router;
