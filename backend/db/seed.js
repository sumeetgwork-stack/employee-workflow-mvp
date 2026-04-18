const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database.sqlite');

// Delete old DB if exists
const fs = require('fs');
if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

console.log('🌱 Seeding Demo Scenario...');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('employee','manager')),
    jira_account_id TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT, description TEXT, deadline TEXT, project_id TEXT, status TEXT, created_at TEXT,
    assigned_to INTEGER REFERENCES users(id),
    assigned_by INTEGER REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER, title TEXT, description TEXT, date_assigned TEXT,
    predicted_duration_minutes INTEGER, actual_duration_minutes INTEGER,
    status TEXT, suggested_workflow TEXT,
    employee_id INTEGER REFERENCES users(id),
    jira_issue_key TEXT,
    priority INTEGER DEFAULT 2,
    day_number INTEGER DEFAULT 1,
    FOREIGN KEY(ticket_id) REFERENCES tickets(id)
  );
  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER REFERENCES users(id), app_name TEXT, window_title TEXT,
    start_time TEXT, end_time TEXT, task_id INTEGER, labeled_by TEXT
  );
  CREATE TABLE IF NOT EXISTS daily_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER REFERENCES users(id), date TEXT,
    tasks_completed INTEGER DEFAULT 0, tasks_skipped INTEGER DEFAULT 0,
    total_active_minutes INTEGER DEFAULT 0, productivity_score INTEGER DEFAULT 0,
    top_apps TEXT DEFAULT '[]'
  );
`);

const bcrypt = require('bcryptjs');
const empHash = bcrypt.hashSync('employee123', 10);
const mgrHash = bcrypt.hashSync('manager123', 10);

// ============ USERS ============
const insertUser = db.prepare('INSERT INTO users (id, email, password_hash, name, role, jira_account_id) VALUES (?, ?, ?, ?, ?, ?)');
insertUser.run(1, 'employee@deepshell.com', empHash, 'Alex Kumar', 'employee', null);
insertUser.run(2, 'sarah@deepshell.com', empHash, 'Sarah Jenkins', 'employee', null);
insertUser.run(3, 'marcus@deepshell.com', empHash, 'Marcus Chen', 'employee', null);
insertUser.run(4, 'emily@deepshell.com', empHash, 'Emily Rodriguez', 'employee', null);
insertUser.run(5, 'manager@deepshell.com', mgrHash, 'Priya Sharma', 'manager', null);

// ============ TICKET ============
const deadline = new Date();
deadline.setDate(deadline.getDate() + 5);
const now = new Date().toISOString();

db.prepare(`INSERT INTO tickets (id, title, description, deadline, project_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
  .run(101, 'Implement new payment gateway integration', 
    'Redesign the checkout flow to support Stripe payment gateway. Must handle card payments, 3D Secure, webhooks for payment confirmation, and proper error handling. Should include loading states and receipt generation.',
    deadline.toISOString(), 'PRJ-ECOM', 'open', now);

// ============ TASKS (pre-broken for Day 1) ============
const insertTask = db.prepare(`INSERT INTO tasks (ticket_id, title, description, date_assigned, predicted_duration_minutes, actual_duration_minutes, status, suggested_workflow) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);

insertTask.run(101, 'Read Stripe API Documentation', 'Analyze the Stripe API integration guide, understand payment intents, checkout sessions, and webhook events', now, 60, 55, 'done', '["Chrome", "Notion"]');
insertTask.run(101, 'Setup Stripe Sandbox Account', 'Create test API keys, configure webhook endpoints in Stripe dashboard, setup test card numbers', now, 30, 25, 'done', '["Chrome"]');
insertTask.run(101, 'Implement Payment Intent Backend', 'Code the Express endpoint for creating Stripe payment intents with proper error handling', now, 180, null, 'in_progress', '["VS Code", "Postman", "Terminal"]');
insertTask.run(101, 'Build Checkout UI Component', 'Create the React checkout form using Stripe Elements with card input, validation, and submit flow', now, 120, null, 'not_started', '["VS Code", "Chrome"]');
insertTask.run(101, 'Write Integration Tests', 'Test the complete payment flow end-to-end using Stripe test cards and mock webhooks', now, 90, null, 'not_started', '["VS Code", "Terminal"]');

// ============ PAST ACTIVITIES (make charts feel real) ============
const insertAct = db.prepare('INSERT INTO activities (employee_id, app_name, window_title, start_time, end_time, task_id, labeled_by) VALUES (?, ?, ?, ?, ?, ?, ?)');

const pastActivities = [
  [1, 'VS Code', 'auth.service.ts', '2026-04-15T09:00:00Z', '2026-04-15T10:30:00Z', 1, 'auto'],
  [1, 'Chrome', 'Stripe Docs — Payment Intents', '2026-04-15T10:30:00Z', '2026-04-15T11:15:00Z', 1, 'auto'],
  [1, 'Slack', '#dev-team', '2026-04-15T11:15:00Z', '2026-04-15T11:30:00Z', null, 'auto'],
  [1, 'Chrome', 'Jira Sprint Board', '2026-04-15T11:30:00Z', '2026-04-15T12:00:00Z', 2, 'auto'],
  [1, 'VS Code', 'payment.controller.ts', '2026-04-15T13:00:00Z', '2026-04-15T15:00:00Z', 2, 'auto'],
  [1, 'Terminal', 'npm run test', '2026-04-15T15:00:00Z', '2026-04-15T15:30:00Z', 2, 'auto'],
  [1, 'Postman', 'POST /api/checkout', '2026-04-16T09:00:00Z', '2026-04-16T09:45:00Z', 3, 'auto'],
  [1, 'VS Code', 'webhook.handler.ts', '2026-04-16T09:45:00Z', '2026-04-16T12:00:00Z', 3, 'auto'],
  [1, 'Chrome', 'Stack Overflow — Stripe webhooks', '2026-04-16T13:00:00Z', '2026-04-16T13:30:00Z', 3, 'auto'],
  [1, 'VS Code', 'CheckoutForm.tsx', '2026-04-16T13:30:00Z', '2026-04-16T16:00:00Z', 3, 'auto'],
  [1, 'Slack', '#code-review', '2026-04-16T16:00:00Z', '2026-04-16T16:30:00Z', null, 'auto'],
  [1, 'VS Code', 'stripe.config.ts', '2026-04-17T09:00:00Z', '2026-04-17T10:30:00Z', 3, 'auto'],
];

for (const act of pastActivities) {
  insertAct.run(...act);
}

// ============ DAILY STATS (3 days of history) ============
const insertStats = db.prepare('INSERT INTO daily_stats (employee_id, date, tasks_completed, tasks_skipped, total_active_minutes, productivity_score, top_apps) VALUES (?, ?, ?, ?, ?, ?, ?)');

// Alex Kumar - 3 days history
insertStats.run(1, '2026-04-15', 3, 0, 360, 92, '["VS Code", "Chrome", "Terminal"]');
insertStats.run(1, '2026-04-16', 4, 1, 420, 87, '["VS Code", "Postman", "Chrome"]');
insertStats.run(1, '2026-04-17', 2, 0, 240, 85, '["VS Code", "Chrome", "Slack"]');

// Sarah Jenkins
insertStats.run(2, '2026-04-15', 2, 0, 300, 78, '["Figma", "Chrome", "Slack"]');
insertStats.run(2, '2026-04-16', 3, 0, 350, 82, '["Figma", "Notion", "Chrome"]');
insertStats.run(2, '2026-04-17', 1, 1, 180, 65, '["Figma", "Slack"]');

// Marcus Chen
insertStats.run(3, '2026-04-15', 4, 0, 400, 95, '["VS Code", "Terminal", "Postman"]');
insertStats.run(3, '2026-04-16', 3, 0, 380, 90, '["VS Code", "Terminal", "Chrome"]');
insertStats.run(3, '2026-04-17', 3, 0, 350, 88, '["VS Code", "Terminal", "Docker"]');

// Emily Rodriguez
insertStats.run(4, '2026-04-15', 5, 0, 380, 91, '["Cypress", "Chrome", "Jira"]');
insertStats.run(4, '2026-04-16', 4, 1, 340, 80, '["Cypress", "VS Code", "Slack"]');
insertStats.run(4, '2026-04-17', 2, 0, 200, 72, '["Cypress", "Chrome"]');

db.close();
console.log('✅ Database seeded successfully with demo scenario!');
console.log('   Employee: Alex Kumar (Software Engineer)');
console.log('   Manager:  Priya Sharma');
console.log('   Ticket:   E-Commerce Checkout Redesign');
console.log('   Tasks:    5 tasks (2 done, 1 in-progress, 2 not started)');
console.log('   History:  3 days of activity and productivity data');
