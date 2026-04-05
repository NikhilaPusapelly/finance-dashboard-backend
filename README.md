# Finance Dashboard Backend

A RESTful backend API for a finance dashboard system with role-based access control (RBAC), financial record management, and analytics.

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Runtime | Node.js + Express | Lightweight, fast to build |
| Database | SQLite (via better-sqlite3) | Zero setup, file-based, native Node.js bindings |
| Auth | JWT (jsonwebtoken) | Stateless, simple to implement |
| Validation | express-validator | Declarative, composable |
| Password hashing | bcryptjs | Industry standard |
| Security | helmet | HTTP security headers |
| CORS | cors | Cross-origin request support |
| Rate Limiting | express-rate-limit | 100 requests per 15 min per IP |

---

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file
cp .env.example .env

# 3. Seed the database with demo users and sample records
npm run seed

# 4. Start the server
npm start

# Development (auto-restart on changes)
npm run dev
```

Server runs on **http://localhost:3000**

---

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.com | admin123 |
| Analyst | analyst@demo.com | analyst123 |
| Viewer | viewer@demo.com | viewer123 |

---

## Role Permissions

| Action | Viewer | Analyst | Admin |
|---|:---:|:---:|:---:|
| Login / view own profile | ✓ | ✓ | ✓ |
| View financial records | ✓ | ✓ | ✓ |
| Access dashboard analytics | ✗ | ✓ | ✓ |
| Create financial records | ✗ | ✓ | ✓ |
| Update financial records | ✗ | ✓ (own only) | ✓ |
| Delete financial records (soft) | ✗ | ✗ | ✓ |
| Manage users (roles, status) | ✗ | ✗ | ✓ |

---

## Role → API Access Map

| Endpoint | Viewer | Analyst | Admin |
|---|:---:|:---:|:---:|
| `GET /api/records` | ✓ | ✓ | ✓ |
| `GET /api/records/:id` | ✓ | ✓ | ✓ |
| `POST /api/records` | ✗ | ✓ | ✓ |
| `PUT /api/records/:id` | ✗ | ✓ (own) | ✓ |
| `DELETE /api/records/:id` | ✗ | ✗ | ✓ |
| `GET /api/dashboard/*` | ✗ | ✓ | ✓ |
| `GET /api/users` | ✗ | ✗ | ✓ |
| `PATCH /api/users/:id/role` | ✗ | ✗ | ✓ |
| `PATCH /api/users/:id/status` | ✗ | ✗ | ✓ |

---

## API Reference

**Base URL:** `http://localhost:3000/api`

All endpoints return:
```json
{ "success": true, "data": { ... } }
```
Errors return:
```json
{ "success": false, "error": { "code": "...", "message": "..." } }
```

### Authentication

#### `POST /api/auth/register`
Register a new user. All new users start as viewer role.
```json
{ "name": "Jane", "email": "jane@example.com", "password": "pass123" }
```

#### `POST /api/auth/login`
Returns a JWT token.
```json
{ "email": "admin@demo.com", "password": "admin123" }
```
Response:
```json
{
  "success": true,
  "data": {
    "user": { "id": 1, "name": "Admin User", "email": "admin@demo.com", "role": "admin" },
    "token": "<jwt_token>"
  }
}
```
Use the token as `Authorization: Bearer <token>` on all protected routes.

#### `GET /api/auth/me`
Returns the currently logged-in user's profile.

---

### Financial Records

All require `Authorization: Bearer <token>`.

#### `GET /api/records`
List records with optional filters and pagination.

| Query Param | Type | Example |
|---|---|---|
| page | integer | ?page=2 |
| limit | integer | ?limit=10 |
| type | income \| expense | ?type=income |
| category | string (max 100 chars) | ?category=rent |
| from | YYYY-MM-DD | ?from=2025-01-01 |
| to | YYYY-MM-DD | ?to=2025-03-31 |

#### `GET /api/records/:id`
Get a single record by ID.

#### `POST /api/records` *(analyst, admin)*
Create a new record.
```json
{
  "amount": 1500.00,
  "type": "expense",
  "category": "rent",
  "date": "2025-04-01",
  "notes": "April rent"
}
```

#### `PUT /api/records/:id` *(analyst — own records only; admin — any)*
Update a record. All fields are optional — only provided fields are updated.

#### `DELETE /api/records/:id` *(admin only)*
Soft deletes the record (sets `deleted_at` timestamp, data is preserved).

---

### Dashboard Analytics

All require analyst or admin role.

#### `GET /api/dashboard/overview`
Single endpoint returning all dashboard data: summary, by-category, monthly trends, and recent activity. Ideal for initial page load.

#### `GET /api/dashboard/summary`
Returns total income, total expenses, net balance, and record count.

#### `GET /api/dashboard/by-category`
Returns totals grouped by category and type.

#### `GET /api/dashboard/monthly-trends?year=2025`
Returns income vs expense for each month of the given year. Always returns 12 months (missing months default to 0).

#### `GET /api/dashboard/recent?limit=10`
Returns the N most recent transactions (default 10, max 50).

---

### User Management *(admin only)*

#### `GET /api/users`
List all users with pagination.

| Query Param | Type | Example |
|---|---|---|
| page | integer | ?page=1 |
| limit | integer | ?limit=10 |

#### `GET /api/users/:id`
Get a specific user.

#### `PATCH /api/users/:id/role`
Change a user's role. Admins cannot change their own role.
```json
{ "role": "analyst" }
```

#### `PATCH /api/users/:id/status`
Activate or deactivate a user. Admins cannot deactivate themselves.
```json
{ "status": "inactive" }
```

---

## Project Structure

```
finance-dashboard/
├── src/
│   ├── app.js                  # Express entry point, middleware setup
│   ├── db/
│   │   ├── database.js         # SQLite connection + schema init
│   │   └── seed.js             # Demo data seeder
│   ├── middleware/
│   │   ├── auth.js             # JWT verify + RBAC authorize()
│   │   └── errorHandler.js     # Validation middleware + global error handler
│   ├── routes/
│   │   ├── auth.js             # Login, register, /me
│   │   ├── users.js            # User management (admin)
│   │   ├── records.js          # CRUD + filtering for financial records
│   │   └── dashboard.js        # Aggregation and analytics endpoints
│   └── utils/
│       └── helpers.js          # AppError class, response helpers, pagination
├── finance.db                  # Created at runtime by SQLite
├── .env.example
├── package.json
└── README.md
```

---

## Design Decisions & Assumptions

1. **better-sqlite3 chosen over sql.js** — uses native Node.js bindings with a synchronous API, which works cleanly with Express without async/await overhead. Easy swap to PostgreSQL via the `pg` library if needed.

2. **Soft delete** — `DELETE /api/records/:id` sets `deleted_at` rather than removing the row. All queries filter `WHERE deleted_at IS NULL`. This preserves audit history and prevents accidental data loss.

3. **Role stored on user, not in a join table** — for three clearly defined roles with no hierarchy complexity, an enum column is the simplest correct solution. A separate roles table would be over-engineering for this scope.

4. **JWT with 24h expiry** — stored client-side, sent as `Authorization: Bearer`. No refresh token implemented (noted as a tradeoff for scope).

5. **Viewer role** can read records but cannot access dashboard analytics. The assumption is that viewers see raw data (a transaction list) while analysts/admins see aggregated insights.

6. **Input validation** uses `express-validator` on every mutation endpoint. Validation errors return HTTP 422 with a structured `details` array so clients can show field-level errors.

7. **Monthly trends always return 12 months** — missing months are filled with `{ income: 0, expenses: 0 }` so frontend chart libraries never receive sparse arrays.

8. **Analysts can only edit their own records** — admins can edit any record. This ownership check is enforced at the route level in `PUT /api/records/:id`.

9. **Admins cannot change or deactivate their own account** — prevents accidental lockout of the only admin.

---

## Tradeoffs

- No refresh tokens (acceptable for assessment scope)
- No search/full-text on records (could add SQLite FTS5 if needed)
- Dashboard `overview` endpoint duplicates SQL from individual endpoints — acceptable for simplicity; in production these would be extracted into service functions
