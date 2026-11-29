CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  login TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'production', 'accounts', 'sales', 'viewer')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS parties (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Customer', 'Supplier', 'Jobber')),
  phone TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS qualities (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  fabric TEXT NOT NULL,
  gsm REAL,
  width REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cost_entries (
  id TEXT PRIMARY KEY,
  entry_date TEXT NOT NULL,
  party_id TEXT NOT NULL REFERENCES parties(id),
  design TEXT NOT NULL,
  quality_id TEXT REFERENCES qualities(id),
  printed_meters REAL NOT NULL CHECK (printed_meters > 0),
  paper_qty REAL NOT NULL DEFAULT 0 CHECK (paper_qty >= 0),
  paper_rate REAL NOT NULL DEFAULT 0 CHECK (paper_rate >= 0),
  c_ml REAL NOT NULL DEFAULT 0 CHECK (c_ml >= 0),
  c_rate REAL NOT NULL DEFAULT 0 CHECK (c_rate >= 0),
  m_ml REAL NOT NULL DEFAULT 0 CHECK (m_ml >= 0),
  m_rate REAL NOT NULL DEFAULT 0 CHECK (m_rate >= 0),
  y_ml REAL NOT NULL DEFAULT 0 CHECK (y_ml >= 0),
  y_rate REAL NOT NULL DEFAULT 0 CHECK (y_rate >= 0),
  k_ml REAL NOT NULL DEFAULT 0 CHECK (k_ml >= 0),
  k_rate REAL NOT NULL DEFAULT 0 CHECK (k_rate >= 0),
  fusing_speed TEXT NOT NULL DEFAULT '',
  duration_hours REAL NOT NULL DEFAULT 0 CHECK (duration_hours >= 0),
  power_kwh REAL NOT NULL DEFAULT 0 CHECK (power_kwh >= 0),
  power_rate REAL NOT NULL DEFAULT 0 CHECK (power_rate >= 0),
  fusing_params TEXT NOT NULL DEFAULT '',
  paper_cost REAL NOT NULL,
  ink_cost REAL NOT NULL,
  power_cost REAL NOT NULL,
  direct_cost REAL NOT NULL,
  cost_per_meter REAL NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cost_entries_date_idx ON cost_entries(entry_date);
CREATE INDEX IF NOT EXISTS cost_entries_party_design_idx ON cost_entries(party_id, design);

PRAGMA user_version = 1;
