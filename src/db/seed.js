const bcrypt = require("bcryptjs");
const { initDb } = require("./database");

function seed() {
  const db = initDb();
  const users = [
    { name: "Admin User",    email: "admin@demo.com",   password: "admin123",   role: "admin" },
    { name: "Analyst User",  email: "analyst@demo.com", password: "analyst123", role: "analyst" },
    { name: "Viewer User",   email: "viewer@demo.com",  password: "viewer123",  role: "viewer" },
  ];

  for (const user of users) {
    const hash = bcrypt.hashSync(user.password, 10);
    db.prepare(`INSERT OR IGNORE INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`)
      .run(user.name, user.email, hash, user.role);
    console.log(`✓ Seeded ${user.role}: ${user.email} / ${user.password}`);
  }

  // Seed some sample records
  const adminRow = db.prepare("SELECT id FROM users WHERE email = ?").get("admin@demo.com");
  if (!adminRow) return;
  const adminId = adminRow.id || adminRow.ID;

  const records = [
    { amount: 5000, type: "income",  category: "salary",       date: "2025-01-10", notes: "Monthly salary",     created_by: adminId },
    { amount: 1200, type: "expense", category: "rent",          date: "2025-01-12", notes: "Office rent",        created_by: adminId },
    { amount: 800,  type: "expense", category: "utilities",     date: "2025-01-15", notes: "Electricity bill",   created_by: adminId },
    { amount: 2500, type: "income",  category: "freelance",     date: "2025-01-20", notes: "Consulting project", created_by: adminId },
    { amount: 450,  type: "expense", category: "subscriptions", date: "2025-02-01", notes: "SaaS tools",         created_by: adminId },
    { amount: 5000, type: "income",  category: "salary",        date: "2025-02-10", notes: "Monthly salary",     created_by: adminId },
    { amount: 1200, type: "expense", category: "rent",          date: "2025-02-12", notes: "Office rent",        created_by: adminId },
    { amount: 300,  type: "expense", category: "travel",        date: "2025-02-18", notes: "Client visit",       created_by: adminId },
    { amount: 3000, type: "income",  category: "freelance",     date: "2025-03-05", notes: "Web project",        created_by: adminId },
    { amount: 600,  type: "expense", category: "utilities",     date: "2025-03-10", notes: "Internet + power",   created_by: adminId },
  ];

  const insertRecord = db.prepare(`
    INSERT OR IGNORE INTO financial_records (amount, type, category, date, notes, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const r of records) {
    insertRecord.run(r.amount, r.type, r.category, r.date, r.notes, r.created_by);
  }
  console.log(`✓ Seeded ${records.length} sample financial records`);
  console.log("\nDone! Run: npm start");
}

try {
  seed();
} catch (err) {
  console.error(err);
}