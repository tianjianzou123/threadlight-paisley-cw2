CREATE TABLE stalls (id TEXT PRIMARY KEY, zone TEXT NOT NULL, step_free INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE TABLE applications (id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, business TEXT NOT NULL, contact TEXT NOT NULL, email TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('Food','Craft','Gifts')), description TEXT NOT NULL, local_maker INTEGER NOT NULL DEFAULT 0, reusable INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), stall_id TEXT REFERENCES stalls(id), revision INTEGER NOT NULL DEFAULT 0, updated_by_request TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX one_trader_per_stall ON applications(stall_id) WHERE status='approved';
--> statement-breakpoint
CREATE INDEX application_status ON applications(status,created_at);
--> statement-breakpoint
CREATE TABLE sessions (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE audit (id TEXT PRIMARY KEY, application_id TEXT NOT NULL, action TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, reset_at INTEGER NOT NULL);
