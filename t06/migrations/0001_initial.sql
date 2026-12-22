CREATE TABLE IF NOT EXISTS plans (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 period_start TEXT NOT NULL,
 period_end TEXT NOT NULL,
 priority TEXT NOT NULL CHECK(priority IN ('high','medium','low')),
 success_criteria TEXT NOT NULL,
 estimated_minutes INTEGER NOT NULL CHECK(estimated_minutes BETWEEN 0 AND 100000),
 source_review_id TEXT REFERENCES reviews(id),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_revisions (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 plan_id TEXT NOT NULL REFERENCES plans(id),
 version INTEGER NOT NULL,
 title TEXT NOT NULL,
 period_start TEXT NOT NULL,
 period_end TEXT NOT NULL,
 priority TEXT NOT NULL,
 success_criteria TEXT NOT NULL,
 estimated_minutes INTEGER NOT NULL,
 recorded_at TEXT NOT NULL,
 UNIQUE(plan_id,version)
);
CREATE TABLE IF NOT EXISTS tasks (
 id TEXT PRIMARY KEY,
 plan_id TEXT NOT NULL REFERENCES plans(id),
 title TEXT NOT NULL,
 due_date TEXT NOT NULL,
 priority TEXT NOT NULL CHECK(priority IN ('high','medium','low')),
 tag TEXT NOT NULL,
 estimated_minutes INTEGER NOT NULL CHECK(estimated_minutes BETWEEN 0 AND 100000),
 completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0,1)),
 completed_at TEXT,
 deleted_at TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_plan ON tasks(plan_id,deleted_at,due_date,id);
CREATE TABLE IF NOT EXISTS completions (
 task_id TEXT PRIMARY KEY REFERENCES tasks(id),
 completed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS executions (
 id TEXT PRIMARY KEY,
 task_id TEXT NOT NULL REFERENCES tasks(id),
 started_at TEXT NOT NULL,
 ended_at TEXT NOT NULL,
 actual_minutes INTEGER NOT NULL CHECK(actual_minutes BETWEEN 0 AND 1440),
 blocker TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_executions_task ON executions(task_id,started_at,id);
CREATE TABLE IF NOT EXISTS reviews (
 id TEXT PRIMARY KEY,
 plan_id TEXT NOT NULL UNIQUE REFERENCES plans(id),
 improvement TEXT NOT NULL,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
