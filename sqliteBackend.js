const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, 'shiftswap.db');
const db = new DatabaseSync(DB_PATH);

// Enable WAL mode for fast concurrent reads/writes
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS branches (
    branch_code TEXT PRIMARY KEY,
    branch_name TEXT NOT NULL,
    branch_address TEXT NOT NULL,
    branch_hours TEXT NOT NULL,
    manager_id TEXT NOT NULL,
    approval_mode TEXT NOT NULL DEFAULT 'manual',
    max_weekly_hours REAL NOT NULL DEFAULT 40,
    approval_timeout_hours REAL NOT NULL DEFAULT 4
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    specialty TEXT,
    hourly_rate REAL DEFAULT 0,
    branch_code TEXT NOT NULL,
    branch_name TEXT,
    branch_address TEXT,
    branch_hours TEXT,
    verified_by_manager INTEGER DEFAULT 0,
    available_for_swaps INTEGER DEFAULT 1,
    desired_max_weekly_hours REAL DEFAULT 40,
    notify_only_my_specialty INTEGER DEFAULT 1,
    unavailable_dates_json TEXT DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shift_slots (
    id TEXT PRIMARY KEY,
    branch_code TEXT NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    hours_duration REAL NOT NULL,
    required_specialty TEXT NOT NULL,
    status TEXT NOT NULL,
    assigned_employee_id TEXT,
    assigned_employee_name TEXT,
    claim_candidate_id TEXT,
    claim_candidate_name TEXT,
    swap_reason TEXT,
    swap_urgency TEXT,
    shift_note TEXT,
    checked_in INTEGER DEFAULT 0,
    checked_in_at TEXT,
    checked_out INTEGER DEFAULT 0,
    checked_out_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    branch_code TEXT NOT NULL,
    target_specialty TEXT,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    read_by_user_ids_json TEXT DEFAULT '[]',
    cleared_by_user_ids_json TEXT DEFAULT '[]',
    created_at TEXT NOT NULL
  );
`);

const notifCols = db.prepare('PRAGMA table_info(notifications)').all();
if (!notifCols.some((c) => c.name === 'cleared_by_user_ids_json')) {
  db.exec(
    "ALTER TABLE notifications ADD COLUMN cleared_by_user_ids_json TEXT DEFAULT '[]';"
  );
}

const upsertBranchStmt = db.prepare(`
  INSERT OR REPLACE INTO branches (
    branch_code, branch_name, branch_address, branch_hours,
    manager_id, approval_mode, max_weekly_hours, approval_timeout_hours
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const upsertUserStmt = db.prepare(`
  INSERT OR REPLACE INTO users (
    id, full_name, email, role, password_salt, password_hash,
    specialty, hourly_rate, branch_code, branch_name, branch_address,
    branch_hours, verified_by_manager, available_for_swaps,
    desired_max_weekly_hours, notify_only_my_specialty,
    unavailable_dates_json, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const upsertSlotStmt = db.prepare(`
  INSERT OR REPLACE INTO shift_slots (
    id, branch_code, date, start_time, end_time, hours_duration,
    required_specialty, status, assigned_employee_id, assigned_employee_name,
    claim_candidate_id, claim_candidate_name, swap_reason, swap_urgency,
    shift_note, checked_in, checked_in_at, checked_out, checked_out_at, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const upsertNotifStmt = db.prepare(`
  INSERT OR REPLACE INTO notifications (
    id, branch_code, target_specialty, type, message, read_by_user_ids_json, cleared_by_user_ids_json, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

function runUpsertBranch(b) {
  if (!b) return;
  upsertBranchStmt.run(
    b.branchCode,
    b.branchName,
    b.branchAddress,
    b.branchHours,
    b.managerId,
    b.approvalMode || 'manual',
    Number(b.maxWeeklyHours ?? 40),
    Number(b.approvalTimeoutHours ?? 4)
  );
}

function runUpsertUser(u) {
  if (!u) return;
  upsertUserStmt.run(
    u.id,
    u.fullName,
    u.email,
    u.role,
    u.passwordSalt,
    u.passwordHash,
    u.specialty ?? null,
    Number(u.hourlyRate ?? 0),
    u.branchCode,
    u.branchName ?? null,
    u.branchAddress ?? null,
    u.branchHours ?? null,
    u.verifiedByManager ? 1 : 0,
    u.availableForSwaps !== false ? 1 : 0,
    Number(u.desiredMaxWeeklyHours ?? 40),
    u.notifyOnlyMySpecialty !== false ? 1 : 0,
    JSON.stringify(u.unavailableDates ?? []),
    u.createdAt
  );
}

function runUpsertSlot(s) {
  if (!s) return;
  upsertSlotStmt.run(
    s.id,
    s.branchCode,
    s.date,
    s.startTime,
    s.endTime,
    Number(s.hoursDuration ?? 8),
    s.requiredSpecialty,
    s.status,
    s.assignedEmployeeId ?? null,
    s.assignedEmployeeName ?? null,
    s.claimCandidateId ?? null,
    s.claimCandidateName ?? null,
    s.swapReason ?? null,
    s.swapUrgency ?? null,
    s.shiftNote ?? null,
    s.checkedIn ? 1 : 0,
    s.checkedInAt ?? null,
    s.checkedOut ? 1 : 0,
    s.checkedOutAt ?? null,
    s.createdAt
  );
}

function runUpsertNotification(n) {
  if (!n) return;
  upsertNotifStmt.run(
    n.id,
    n.branchCode,
    n.targetSpecialty ?? null,
    n.type,
    n.message,
    JSON.stringify(n.readByUserIds ?? []),
    JSON.stringify(n.clearedByUserIds ?? []),
    n.createdAt
  );
}

function readFullStateFromSqlite() {
  const branchRows = db.prepare('SELECT * FROM branches').all();
  const branches = {};
  for (const r of branchRows) {
    branches[r.branch_code] = {
      branchCode: r.branch_code,
      branchName: r.branch_name,
      branchAddress: r.branch_address,
      branchHours: r.branch_hours,
      managerId: r.manager_id,
      approvalMode: r.approval_mode,
      maxWeeklyHours: Number(r.max_weekly_hours),
      approvalTimeoutHours: Number(r.approval_timeout_hours),
    };
  }

  const userRows = db
    .prepare('SELECT * FROM users ORDER BY created_at ASC')
    .all();
  const allUsers = userRows.map((u) => ({
    id: u.id,
    fullName: u.full_name,
    email: u.email,
    role: u.role,
    passwordSalt: u.password_salt,
    passwordHash: u.password_hash,
    specialty: u.specialty || undefined,
    hourlyRate: Number(u.hourly_rate || 0),
    branchCode: u.branch_code,
    branchName: u.branch_name || undefined,
    branchAddress: u.branch_address || undefined,
    branchHours: u.branch_hours || undefined,
    verifiedByManager: Boolean(u.verified_by_manager),
    availableForSwaps: Boolean(u.available_for_swaps),
    desiredMaxWeeklyHours: Number(u.desired_max_weekly_hours || 40),
    notifyOnlyMySpecialty: Boolean(u.notify_only_my_specialty),
    unavailableDates: JSON.parse(u.unavailable_dates_json || '[]'),
    createdAt: u.created_at,
  }));

  const slotRows = db
    .prepare('SELECT * FROM shift_slots ORDER BY date ASC, start_time ASC')
    .all();
  const shiftSlots = slotRows.map((s) => ({
    id: s.id,
    branchCode: s.branch_code,
    date: s.date,
    startTime: s.start_time,
    endTime: s.end_time,
    hoursDuration: Number(s.hours_duration),
    requiredSpecialty: s.required_specialty,
    status: s.status,
    assignedEmployeeId: s.assigned_employee_id || null,
    assignedEmployeeName: s.assigned_employee_name || null,
    claimCandidateId: s.claim_candidate_id || null,
    claimCandidateName: s.claim_candidate_name || null,
    swapReason: s.swap_reason || undefined,
    swapUrgency: s.swap_urgency || undefined,
    shiftNote: s.shift_note || undefined,
    checkedIn: Boolean(s.checked_in),
    checkedInAt: s.checked_in_at || undefined,
    checkedOut: Boolean(s.checked_out),
    checkedOutAt: s.checked_out_at || undefined,
    createdAt: s.created_at,
  }));

  const notifRows = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC')
    .all();
  const notifications = notifRows.map((n) => ({
    id: n.id,
    branchCode: n.branch_code,
    targetSpecialty: n.target_specialty || undefined,
    type: n.type,
    message: n.message,
    readByUserIds: JSON.parse(n.read_by_user_ids_json || '[]'),
    clearedByUserIds: JSON.parse(n.cleared_by_user_ids_json || '[]'),
    createdAt: n.created_at,
  }));

  return {
    dbPath: DB_PATH,
    branches,
    allUsers,
    shiftSlots,
    notifications,
  };
}

function executeSingleOp(item) {
  if (!item || typeof item !== 'object') return;
  switch (item.op) {
    case 'upsert_branch': {
      runUpsertBranch(item.branch);
      break;
    }
    case 'upsert_user': {
      runUpsertUser(item.user);
      if (item.syncAssignedName && item.user) {
        db.prepare(
          'UPDATE shift_slots SET assigned_employee_name = ? WHERE assigned_employee_id = ?'
        ).run(item.user.fullName, item.user.id);
      }
      break;
    }
    case 'upsert_shift': {
      runUpsertSlot(item.slot);
      if (item.notification) {
        runUpsertNotification(item.notification);
      }
      break;
    }
    case 'delete_shift': {
      if (item.slotId) {
        db.prepare('DELETE FROM shift_slots WHERE id = ?').run(item.slotId);
      }
      break;
    }
    case 'insert_notification': {
      runUpsertNotification(item.notification);
      break;
    }
    case 'mark_notifications_read': {
      const { userId, notificationIds = [] } = item;
      if (!userId || !Array.isArray(notificationIds)) break;
      const selectStmt = db.prepare(
        'SELECT read_by_user_ids_json FROM notifications WHERE id = ?'
      );
      const updateStmt = db.prepare(
        'UPDATE notifications SET read_by_user_ids_json = ? WHERE id = ?'
      );
      for (const nId of notificationIds) {
        const row = selectStmt.get(nId);
        if (!row) continue;
        const arr = JSON.parse(row.read_by_user_ids_json || '[]');
        if (!arr.includes(userId)) {
          arr.push(userId);
          updateStmt.run(JSON.stringify(arr), nId);
        }
      }
      break;
    }
    case 'clear_notifications': {
      const { userId, branchCode } = item;
      if (!userId || !branchCode) break;
      const rows = db
        .prepare(
          'SELECT id, cleared_by_user_ids_json FROM notifications WHERE branch_code = ?'
        )
        .all(branchCode);
      const updateStmt = db.prepare(
        'UPDATE notifications SET cleared_by_user_ids_json = ? WHERE id = ?'
      );
      for (const r of rows) {
        const arr = JSON.parse(r.cleared_by_user_ids_json || '[]');
        if (!arr.includes(userId)) {
          arr.push(userId);
          updateStmt.run(JSON.stringify(arr), r.id);
        }
      }
      break;
    }
    case 'regenerate_branch_code': {
      const { oldCode, newCode, managerId } = item;
      if (!oldCode || !newCode) break;
      db.prepare('UPDATE branches SET branch_code = ? WHERE branch_code = ?').run(
        newCode,
        oldCode
      );
      db.prepare('UPDATE users SET branch_code = ? WHERE branch_code = ?').run(
        newCode,
        oldCode
      );
      if (managerId) {
        db.prepare('UPDATE users SET branch_code = ? WHERE id = ?').run(
          newCode,
          managerId
        );
      }
      db.prepare(
        'UPDATE shift_slots SET branch_code = ? WHERE branch_code = ?'
      ).run(newCode, oldCode);
      db.prepare(
        'UPDATE notifications SET branch_code = ? WHERE branch_code = ?'
      ).run(newCode, oldCode);
      break;
    }
    case 'reset_all': {
      db.exec('DELETE FROM branches;');
      db.exec('DELETE FROM users;');
      db.exec('DELETE FROM shift_slots;');
      db.exec('DELETE FROM notifications;');
      break;
    }
    default:
      break;
  }
}

function executeAtomicOpsInSqlite(ops) {
  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    for (const opItem of ops) {
      executeSingleOp(opItem);
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
  return readFullStateFromSqlite();
}

function writeFullStateToSqlite(payload) {
  if (payload && Array.isArray(payload.ops)) {
    return executeAtomicOpsInSqlite(payload.ops);
  }
  if (payload && typeof payload.op === 'string') {
    return executeAtomicOpsInSqlite([payload]);
  }

  const {
    branches = {},
    allUsers = [],
    shiftSlots = [],
    notifications = [],
  } = payload || {};

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    db.exec('DELETE FROM branches;');
    db.exec('DELETE FROM users;');
    db.exec('DELETE FROM shift_slots;');
    db.exec('DELETE FROM notifications;');

    for (const code of Object.keys(branches)) {
      runUpsertBranch(branches[code]);
    }
    for (const u of allUsers) {
      runUpsertUser(u);
    }
    for (const s of shiftSlots) {
      runUpsertSlot(s);
    }
    for (const n of notifications) {
      runUpsertNotification(n);
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return readFullStateFromSqlite();
}

function handleSqliteApiRequest(req, res, next) {
  if (!req.url || !req.url.startsWith('/api/sqlite')) {
    return next();
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === 'GET') {
    try {
      const state = readFullStateFromSqlite();
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(state));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: String(err) }));
    }
    return;
  }

  if (req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        const parsed = body ? JSON.parse(body) : {};
        const updatedState = writeFullStateToSqlite(parsed);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(updatedState));
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: String(err) }));
      }
    });
    return;
  }

  return next();
}

if (require.main === module) {
  const http = require('http');
  const PORT = process.env.SQLITE_PORT ? Number(process.env.SQLITE_PORT) : 4000;
  const server = http.createServer((req, res) => {
    handleSqliteApiRequest(req, res, () => {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not found' }));
    });
  });
  server.listen(PORT, () => {
    console.log(
      `SQLite backend server running at http://localhost:${PORT}/api/sqlite (DB: ${DB_PATH})`
    );
  });
}

module.exports = {
  DB_PATH,
  readFullStateFromSqlite,
  writeFullStateToSqlite,
  executeAtomicOpsInSqlite,
  handleSqliteApiRequest,
};
