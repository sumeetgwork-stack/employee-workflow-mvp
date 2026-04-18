const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { initMonitor, toggleIdle } = require('./services/monitor.service');
const aiService = require('./services/ai.service');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Initialize Database
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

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
    title TEXT,
    description TEXT,
    deadline TEXT,
    project_id TEXT,
    status TEXT,
    created_at TEXT,
    assigned_to INTEGER REFERENCES users(id),
    assigned_by INTEGER REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER,
    title TEXT,
    description TEXT,
    date_assigned TEXT,
    predicted_duration_minutes INTEGER,
    actual_duration_minutes INTEGER,
    status TEXT,
    suggested_workflow TEXT,
    employee_id INTEGER REFERENCES users(id),
    jira_issue_key TEXT,
    jira_issue_title TEXT,
    priority INTEGER DEFAULT 2,
    day_number INTEGER DEFAULT 1,
    FOREIGN KEY(ticket_id) REFERENCES tickets(id)
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER REFERENCES users(id),
    app_name TEXT,
    window_title TEXT,
    start_time TEXT,
    end_time TEXT,
    task_id INTEGER,
    labeled_by TEXT
  );

  CREATE TABLE IF NOT EXISTS daily_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER REFERENCES users(id),
    date TEXT,
    tasks_completed INTEGER DEFAULT 0,
    tasks_skipped INTEGER DEFAULT 0,
    total_active_minutes INTEGER DEFAULT 0,
    productivity_score INTEGER DEFAULT 0,
    top_apps TEXT DEFAULT '[]'
  );
`);

// ============ AUTHENTICATION ============
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const JWT_SECRET = process.env.JWT_SECRET || 'deepshell-super-secret-key';

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = db.prepare('SELECT id, email, name, role, jira_account_id FROM users WHERE id = ?').get(decoded.id);
    if (!req.user) return res.status(401).json({ error: 'User not found' });
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

app.post('/api/auth/signup', (req, res) => {
  const { email, password, name, role } = req.body;
  try {
    const hash = bcrypt.hashSync(password, 10);
    const info = db.prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)').run(email, hash, name, role);
    const token = jwt.sign({ id: info.lastInsertRowid, role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: info.lastInsertRowid, email, name, role } });
  } catch (err) {
    res.status(400).json({ error: 'Email already exists' });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

const jiraService = require('./services/jira.service');

// ============ API ROUTES ============
app.get('/api/tickets', async (req, res) => {
  try {
    const liveTickets = await jiraService.fetchLiveTickets();
    res.json({ tickets: liveTickets });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch Jira tickets' });
  }
});

// GET tasks for a Jira ticket key
app.get('/api/tickets/:issue_key/tasks', (req, res) => {
  const rows = db.prepare('SELECT * FROM tasks WHERE jira_issue_key = ? ORDER BY priority ASC, id ASC').all(req.params.issue_key);
  res.json({
    tasks: rows.map(r => ({
      ...r,
      suggested_workflow: JSON.parse(r.suggested_workflow || '[]')
    }))
  });
});

// POST update task status
app.post('/api/tasks/:id/status', (req, res) => {
  const { status } = req.body;
  const task = db.prepare('SELECT employee_id FROM tasks WHERE id = ?').get(req.params.id);
  
  const info = db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, req.params.id);
  
  if (task) syncDailyStats(task.employee_id);
  
  res.json({ success: true, changes: info.changes });
});

// GET all tasks (flat list filtered by employee_id, if passed as query param)
app.get('/api/tasks', (req, res) => {
  const empId = req.query.employee_id;
  let rows;
  if (empId) {
    rows = db.prepare('SELECT * FROM tasks WHERE employee_id = ? ORDER BY priority ASC, id DESC').all(empId);
  } else {
    rows = db.prepare('SELECT * FROM tasks ORDER BY priority ASC, id DESC').all();
  }
  
  res.json({
    tasks: rows.map(r => ({
      ...r,
      suggested_workflow: JSON.parse(r.suggested_workflow || '[]')
    }))
  });
});

// SSE: Live activity stream
let clients = [];
app.get('/api/activity/live', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  clients.push(res);
  req.on('close', () => {
    clients = clients.filter(c => c !== res);
  });
});

const notifyActivity = (activity) => {
  clients.forEach(c => c.write(`data: ${JSON.stringify(activity)}\n\n`));
};

const syncDailyStats = (employeeId) => {
  const today = new Date().toISOString().split('T')[0];
  
  try {
    // 1. Calculate Active Minutes & Ratios
    const statsQuery = db.prepare(`
      SELECT 
        COUNT(*) as total_records,
        SUM(CASE WHEN task_id IS NOT NULL THEN 1 ELSE 0 END) as mapped_records
      FROM activities 
      WHERE employee_id = ? AND start_time LIKE ?
    `).get(employeeId, `${today}%`);

    const totalRecords = statsQuery.total_records || 0;
    const mappedRecords = statsQuery.mapped_records || 0;

    const totalActiveMinutes = Math.round(totalRecords / 12); // 5s interval -> 12 per min
    const productivityScore = totalRecords > 0 ? Math.round((mappedRecords / totalRecords) * 100) : 0;

    // 2. Task counts
    const taskStats = db.prepare(`
      SELECT 
        SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) as skipped
      FROM tasks 
      WHERE employee_id = ?
    `).get(employeeId);

    // 3. Top Apps
    const topApps = db.prepare(`
      SELECT app_name
      FROM activities
      WHERE employee_id = ? AND start_time LIKE ?
      GROUP BY app_name
      ORDER BY COUNT(*) DESC
      LIMIT 3
    `).all(employeeId, `${today}%`).map(r => r.app_name);

    // UPSERT
    const existing = db.prepare('SELECT id FROM daily_stats WHERE employee_id = ? AND date = ?').get(employeeId, today);
    
    if (existing) {
      db.prepare(`
        UPDATE daily_stats SET 
          tasks_completed = ?, 
          tasks_skipped = ?, 
          total_active_minutes = ?, 
          productivity_score = ?, 
          top_apps = ?
        WHERE id = ?
      `).run(taskStats.completed || 0, taskStats.skipped || 0, totalActiveMinutes, productivityScore, JSON.stringify(topApps), existing.id);
    } else {
      db.prepare(`
        INSERT INTO daily_stats (employee_id, date, tasks_completed, tasks_skipped, total_active_minutes, productivity_score, top_apps)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(employeeId, today, taskStats.completed || 0, taskStats.skipped || 0, totalActiveMinutes, productivityScore, JSON.stringify(topApps));
    }
  } catch (err) {
    console.error(`[StatsSync] Error for emp ${employeeId}:`, err.message);
  }
};

// POST label an activity to a task
app.post('/api/activity/label', (req, res) => {
  const { activityId, taskId } = req.body;
  const activity = db.prepare('SELECT employee_id FROM activities WHERE id = ?').get(activityId);
  
  const info = db.prepare('UPDATE activities SET task_id = ?, labeled_by = ? WHERE id = ?').run(taskId, 'user', activityId);
  
  if (activity) syncDailyStats(activity.employee_id);
  
  res.json({ success: true, changes: info.changes });
});

// GET activity log (historical mapping)
app.get('/api/activity/log', (req, res) => {
  const employeeId = req.query.employee_id || 2; // default Alex MVP
  const rows = db.prepare(`
    SELECT a.*, t.title as task_title 
    FROM activities a
    LEFT JOIN tasks t ON a.task_id = t.id
    WHERE a.employee_id = ?
    ORDER BY a.start_time DESC LIMIT 500
  `).all(employeeId);
  res.json({ activities: rows });
});

// ============ MANAGER ENDPOINTS ============

app.get('/api/employees', (req, res) => {
  const rows = db.prepare('SELECT id, email, name, role FROM users WHERE role = ?').all('employee');
  res.json({ employees: rows });
});

app.get('/api/manager/stats', (req, res) => {
  const employees = db.prepare('SELECT id, email, name FROM users WHERE role = ?').all('employee');
  const today = new Date().toISOString().split('T')[0];

  const result = employees.map(emp => {
    const stats = db.prepare('SELECT * FROM daily_stats WHERE employee_id = ? ORDER BY date DESC LIMIT 7').all(emp.id);
    const todayStats = stats.find(s => s.date === today) || {
      tasks_completed: 0, tasks_skipped: 0, total_active_minutes: 0, productivity_score: 0, top_apps: '[]'
    };
    return {
      ...emp,
      today: { ...todayStats, top_apps: JSON.parse(todayStats.top_apps || '[]') },
      history: stats.map(s => ({ ...s, top_apps: JSON.parse(s.top_apps || '[]') }))
    };
  });

  res.json({ employees: result });
});

app.get('/api/manager/employee/:id', (req, res) => {
  const emp = db.prepare('SELECT id, email, name FROM users WHERE id = ? AND role = ?').get(req.params.id, 'employee');
  if (!emp) return res.status(404).json({ error: 'Employee not found' });

  const tasks = db.prepare(`
    SELECT * FROM tasks 
    WHERE employee_id = ?
    ORDER BY id DESC LIMIT 20
  `).all(emp.id);

  const activities = db.prepare('SELECT * FROM activities WHERE employee_id = ? ORDER BY id DESC LIMIT 30').all(req.params.id);
  const stats = db.prepare('SELECT * FROM daily_stats WHERE employee_id = ? ORDER BY date DESC LIMIT 7').all(req.params.id);

  res.json({
    employee: emp,
    tasks: tasks.map(r => ({ ...r, suggested_workflow: JSON.parse(r.suggested_workflow || '[]') })),
    activities,
    stats: stats.map(s => ({ ...s, top_apps: JSON.parse(s.top_apps || '[]') }))
  });
});
app.post('/api/manager/tickets', authMiddleware, async (req, res) => {
  if (req.user.role !== 'manager') return res.status(403).json({ error: 'Forbidden' });
  const { title, description, employeeId } = req.body;

  if (!title || !description) return res.status(400).json({ error: 'Missing title or description' });

  let employeeEmail = null;
  if (employeeId) {
    const emp = db.prepare('SELECT email FROM users WHERE id = ?').get(employeeId);
    if (emp) employeeEmail = emp.email;
  }

  try {
    const jiraRes = await jiraService.createLiveTicket({ title, description, employeeEmail });
    res.json({ success: true, ticket: jiraRes });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create Jira ticket' });
  }
});

// ============ AI ENDPOINTS ============

app.post('/api/ai/breakdown-ticket', async (req, res) => {
  try {
    const { issueKey, employeeId } = req.body;
    
    // 1. Fetch full details from Jira
    const ticket = await jiraService.getTicketDetails(issueKey);
    if (!ticket) return res.status(404).json({ error: 'Jira issue not found' });

    // 2. Ask Gemini to break it down
    const analysis = await aiService.breakdownTicket(ticket);
    const tasks = analysis.tasks || [];

    // 3. Store AI-generated tasks in our local DB linked to this Jira issue and employee
    const insert = db.prepare(`
      INSERT INTO tasks (jira_issue_key, jira_issue_title, title, description, date_assigned, predicted_duration_minutes, status, suggested_workflow, employee_id, priority, day_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.transaction(() => {
      for (const t of tasks) {
        insert.run(
          ticket.key,
          ticket.title,
          t.title,
          t.description,
          new Date().toISOString(),
          t.estimated_minutes,
          'not_started',
          JSON.stringify(t.suggested_workflow || []),
          employeeId,
          t.priority_level || 2,
          t.day || 1
        );
      }
    })();

    res.json({ success: true, generatedTasks: tasks, message: `Successfully generated ${tasks.length} subtasks from Jira.` });
  } catch (err) {
    console.error('Breakdown Error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/suggest-workflow', async (req, res) => {
  try {
    const { taskTitle } = req.body;
    const result = await aiService.suggestWorkflow(taskTitle);
    res.json({ success: true, workflow: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/regenerate-checklist', async (req, res) => {
  try {
    const result = await aiService.regenerateChecklist();
    res.json({ success: true, message: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ DEMO CONTROL ENDPOINTS ============

app.post('/api/demo/toggle-idle', (req, res) => {
  const isIdle = toggleIdle();
  res.json({ idle: isIdle });
});

app.post('/api/demo/fast-forward', (req, res) => {
  // Simulate end-of-day: mark all in_progress as done, trigger regen
  db.prepare("UPDATE tasks SET status = 'done' WHERE status = 'in_progress'").run();
  res.json({ success: true, message: 'Fast-forwarded. All in-progress tasks marked done.' });
});

app.post('/api/demo/skip-task', (req, res) => {
  const { taskId } = req.body;
  if (taskId) {
    db.prepare("UPDATE tasks SET status = 'skipped' WHERE id = ?").run(taskId);
  } else {
    // Skip first not_started task
    const task = db.prepare("SELECT id FROM tasks WHERE status = 'not_started' LIMIT 1").get();
    if (task) db.prepare("UPDATE tasks SET status = 'skipped' WHERE id = ?").run(task.id);
  }
  res.json({ success: true, message: 'Task skipped. Checklist will regenerate tonight.' });
});

// ============ TOOL LAUNCHER ============

const { exec } = require('child_process');

// Map tool names to actual Windows launch commands
const TOOL_COMMANDS = {
  'VS Code':   'code',
  'Chrome':    'start chrome',
  'Terminal':  'start wt',             // Windows Terminal
  'Postman':   'start "" "postman"',
  'Slack':     'start "" "slack"',
  'Notion':    'start "" "notion"',
  'Figma':     'start "" "figma"',
  'Docker':    'start "" "Docker Desktop"',
  'Jira':      'start chrome https://jira.atlassian.com',
  'Cypress':   'npx cypress open',
};

// Map tool names to their underlying process names for window management
const PROCESS_NAMES = {
  'VS Code':   'Code',
  'Chrome':    'chrome,msedge',
  'Terminal':  'WindowsTerminal,powershell,cmd',
  'Slack':     'slack',
  'Postman':   'Postman',
  'Figma':     'Figma',
  'Jira':      'chrome,msedge',
};


app.post('/api/tools/arrange', (req, res) => {
  const { mainTool, otherTools } = req.body;
  if (!mainTool) return res.status(400).json({ error: 'mainTool is required' });

  const mainProcess = PROCESS_NAMES[mainTool] || mainTool;
  // Use semicolons to separate different tool groups (each group may have comma-separated alternatives)
  const otherProcesses = (otherTools || [])
    .map(t => PROCESS_NAMES[t] || t)
    .join(';');

  const scriptPath = path.join(__dirname, 'scripts', 'arrange-windows.ps1');
  const cmd = `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}" -MainProcess "${mainProcess}" -StackedProcesses "${otherProcesses}"`;
  
  console.log(`🔀 Arranging windows | Main: ${mainProcess} | Others: ${otherProcesses}`);

  exec(cmd, (error, stdout, stderr) => {
    if (stdout) console.log('Arrange stdout:', stdout.trim());
    if (stderr) console.warn('Arrange stderr:', stderr.trim());
    if (error) {
      console.error('Arrange error:', error.message);
      return res.status(500).json({ error: 'Failed to arrange windows' });
    }
    res.json({ success: true, message: 'Windows arranged' });
  });
});

// === GLOBAL STATE FOR OS MONITOR ===
let sseClients = [];
let monitorInterval = null;
let activeTrackedTools = [];
let currentMainTool = null;
let isArranging = false;

// One-shot PS script to get the currently focused window's process name
const GET_FOCUS_SCRIPT = path.join(__dirname, 'scripts', 'get-focused-window.ps1');
const GET_FOCUS_CMD = `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${GET_FOCUS_SCRIPT}"`;

app.get('/api/tools/monitor/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  
  sseClients.push(res);
  req.on('close', () => { sseClients = sseClients.filter(c => c !== res); });
});

app.post('/api/tools/monitor/start', (req, res) => {
  const { tools } = req.body;
  if (Array.isArray(tools)) {
    activeTrackedTools = tools;
    console.log(`👁 Monitor tracking tools: ${tools.join(', ')}`);
  }
  
  if (!monitorInterval) {
    console.log('👁 Starting OS window monitor polling...');
    
    monitorInterval = setInterval(() => {
      if (isArranging || activeTrackedTools.length < 2) return;
      
      exec(GET_FOCUS_CMD, { timeout: 3000 }, (err, stdout) => {
        if (err || !stdout) return;
        
        const pName = stdout.trim();
        if (!pName) return;
        
        // Match incoming OS process to our internal activeTrackedTools
        let matchedTool = null;
        for (const tool of activeTrackedTools) {
          const mappings = (PROCESS_NAMES[tool] || tool).split(',').map(s => s.trim().toLowerCase());
          if (mappings.includes(pName.toLowerCase())) {
            matchedTool = tool;
            break;
          }
        }
        
        if (matchedTool && matchedTool !== currentMainTool) {
          console.log(`👁 OS Monitor detected switch to: ${matchedTool}`);
          currentMainTool = matchedTool;
          isArranging = true;
          
          // Notify frontend UI to update glowing tag
          sseClients.forEach(c => c.write(`data: ${JSON.stringify({ type: 'MAIN_TOOL_SWITCHED', toolName: matchedTool })}\n\n`));
          
          const otherTools = activeTrackedTools.filter(t => t !== matchedTool);
          
          // Trigger rearrangement — semicolons separate tool groups
          const mainP = PROCESS_NAMES[matchedTool] || matchedTool;
          const otherP = otherTools.map(t => PROCESS_NAMES[t] || t).join(';');
          const arrangeScript = path.join(__dirname, 'scripts', 'arrange-windows.ps1');
          const cmd = `powershell.exe -ExecutionPolicy Bypass -File "${arrangeScript}" -MainProcess "${mainP}" -StackedProcesses "${otherP}"`;
          
          console.log(`🔀 Monitor arrange | Main: ${mainP} | Others: ${otherP}`);
          exec(cmd, (err2, stdout2, stderr2) => {
            if (err2) console.error('Monitor arrange error:', err2.message);
            setTimeout(() => { isArranging = false; }, 2000);
          });
        }
      });
    }, 800); // Poll every 800ms
  }

  res.json({ success: true, tracking: activeTrackedTools });
});

app.post('/api/tools/float', (req, res) => {
  const { toolName } = req.body;
  if (!toolName) return res.status(400).json({ error: 'toolName is required' });

  const processName = PROCESS_NAMES[toolName] || toolName;
  const scriptPath = path.join(__dirname, 'scripts', 'float-window.ps1');
  
  const cmd = `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}" -ProcessName "${processName}"`;
  
  console.log(`🎈 Floating window | Process: ${processName}`);

  exec(cmd, (error) => {
    if (error) {
      console.error('Float error:', error.message);
      return res.status(500).json({ error: 'Failed to float window' });
    }
    res.json({ success: true });
  });
});


app.post('/api/tools/launch', (req, res) => {
  const { toolName } = req.body;
  
  if (!toolName) {
    return res.status(400).json({ error: 'toolName is required' });
  }

  // Try the mapped command first, fall back to generic 'start' 
  let cmd = TOOL_COMMANDS[toolName];
  
  if (!cmd) {
    // Try to launch by name generically on Windows
    cmd = `start "" "${toolName}"`;
  }

  console.log(`🚀 Launching tool: ${toolName} → ${cmd}`);

  exec(cmd, { shell: 'cmd.exe' }, (error, stdout, stderr) => {
    if (error) {
      console.warn(`⚠️ Could not launch "${toolName}" via "${cmd}":`, error.message);
      
      // Fallback: try searching in Start Menu
      const fallbackCmd = `start "" "${toolName}"`;
      exec(fallbackCmd, { shell: 'cmd.exe' }, (err2) => {
        if (err2) {
          return res.json({ 
            success: false, 
            launched: false, 
            message: `Could not find "${toolName}" on this machine. Is it installed?`,
            toolName 
          });
        }
        return res.json({ success: true, launched: true, toolName, message: `${toolName} launched (fallback)` });
      });
      return;
    }

    res.json({ success: true, launched: true, toolName, message: `${toolName} launched successfully` });
  });
});

// ============ ACTIVITY MONITOR ============

initMonitor((activity) => {
  const activeTask = db.prepare("SELECT id, employee_id FROM tasks WHERE status = 'in_progress' LIMIT 1").get();
  
  if (!activeTask) return; // Only start tracking if the user is in Focus Mode
  
  const taskId = activeTask.id;
  const employeeId = activeTask.employee_id;
  const timestamp = new Date().toISOString();
  
  const info = db.prepare(
    'INSERT INTO activities (employee_id, app_name, window_title, start_time, task_id, labeled_by) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(employeeId, activity.app_name, activity.window_title, timestamp, taskId, 'auto');

  syncDailyStats(employeeId);
  notifyActivity({ ...activity, id: info.lastInsertRowid, task_id: taskId, start_time: timestamp });
});

// ============ START SERVER ============

app.listen(PORT, () => {
  console.log(`✅ Backend API Server running on http://localhost:${PORT}`);
});
