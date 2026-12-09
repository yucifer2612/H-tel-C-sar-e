// Auto-generated Vercel Serverless Express entry for Hôtel Césarée. Do not edit manually.


// server/app.ts
import express2 from "express";
import fs3 from "node:fs";
import path3 from "node:path";

// server/db.ts
import fs from "node:fs";
import path from "node:path";
import { createClient as createHttpLibsqlClient } from "@libsql/client/http";
var DATA_DIR = process.env.VERCEL ? path.join("/tmp", "cesaree-hotel-data") : path.resolve(process.cwd(), "data");
var DB_PATH = path.join(DATA_DIR, "cesaree_hotel.db");
function normalizeParam(value) {
  if (value === void 0 || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") return value;
  if (value instanceof Uint8Array || value instanceof ArrayBuffer) return value;
  return String(value);
}
function normalizeRow(columns, row) {
  const out = {};
  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
    const val = row[col] !== void 0 ? row[col] : row[i];
    out[col] = typeof val === "bigint" ? Number(val) : val;
  }
  return out;
}
function normalizeResultSet(rs) {
  const cols = rs.columns || [];
  return (rs.rows || []).map((r) => normalizeRow(cols, r));
}
function createTursoExecutor(runner) {
  return {
    prepare(sql) {
      return {
        async get(...params) {
          const rs = await runner.execute({
            sql,
            args: params.map(normalizeParam)
          });
          if (!rs.rows || rs.rows.length === 0) return void 0;
          return normalizeRow(rs.columns || [], rs.rows[0]);
        },
        async all(...params) {
          const rs = await runner.execute({
            sql,
            args: params.map(normalizeParam)
          });
          return normalizeResultSet(rs);
        },
        async run(...params) {
          const rs = await runner.execute({
            sql,
            args: params.map(normalizeParam)
          });
          return {
            changes: Number(rs.rowsAffected ?? 0),
            lastInsertRowid: Number(rs.lastInsertRowid ?? 0)
          };
        }
      };
    },
    async exec(sql) {
      await runner.executeMultiple(sql);
    }
  };
}
function normalizeLocalRow(row) {
  if (!row || typeof row !== "object") return row;
  const src = row;
  const out = {};
  for (const key of Object.keys(src)) {
    const val = src[key];
    out[key] = typeof val === "bigint" ? Number(val) : val;
  }
  return out;
}
function createLocalSqliteClient(nativeDb, driver) {
  let txQueue = Promise.resolve();
  const executor = {
    prepare(sql) {
      const stmt = nativeDb.prepare(sql);
      return {
        async get(...params) {
          const row = stmt.get(...params.map(normalizeParam));
          return row === void 0 ? void 0 : normalizeLocalRow(row);
        },
        async all(...params) {
          const rows = stmt.all(...params.map(normalizeParam));
          return rows.map(normalizeLocalRow);
        },
        async run(...params) {
          const info = stmt.run(...params.map(normalizeParam));
          return {
            changes: Number(info.changes ?? 0),
            lastInsertRowid: Number(info.lastInsertRowid ?? 0)
          };
        }
      };
    },
    async exec(sql) {
      nativeDb.exec(sql);
    }
  };
  return {
    ...executor,
    driver,
    persistent: driver === "local_sqlite",
    async transaction(fn) {
      const runTx = async () => {
        nativeDb.exec("BEGIN IMMEDIATE");
        try {
          const value = await fn(executor);
          nativeDb.exec("COMMIT");
          return value;
        } catch (err) {
          try {
            nativeDb.exec("ROLLBACK");
          } catch {
          }
          throw err;
        }
      };
      const resultPromise = txQueue.then(runTx, runTx);
      txQueue = resultPromise.then(
        () => void 0,
        () => void 0
      );
      return resultPromise;
    }
  };
}
function wrapLibsqlClient(client, driver, persistent) {
  const baseExecutor = createTursoExecutor(client);
  return {
    ...baseExecutor,
    driver,
    persistent,
    async transaction(fn) {
      const rawTx = await client.transaction("write");
      const txExec = {
        prepare(sql) {
          return {
            async get(...params) {
              const rs = await rawTx.execute({
                sql,
                args: params.map(normalizeParam)
              });
              if (!rs.rows || rs.rows.length === 0) return void 0;
              return normalizeRow(rs.columns || [], rs.rows[0]);
            },
            async all(...params) {
              const rs = await rawTx.execute({
                sql,
                args: params.map(normalizeParam)
              });
              return normalizeResultSet(rs);
            },
            async run(...params) {
              const rs = await rawTx.execute({
                sql,
                args: params.map(normalizeParam)
              });
              return {
                changes: Number(rs.rowsAffected ?? 0),
                lastInsertRowid: Number(rs.lastInsertRowid ?? 0)
              };
            }
          };
        },
        async exec(sql) {
          await rawTx.executeMultiple(sql);
        }
      };
      try {
        const value = await fn(txExec);
        await rawTx.commit();
        return value;
      } catch (err) {
        try {
          await rawTx.rollback();
        } catch {
        }
        throw err;
      } finally {
        try {
          rawTx.close();
        } catch {
        }
      }
    }
  };
}
function createTursoClient(rawUrl, authToken) {
  const httpUrl = rawUrl.trim().replace(/^libsql:\/\//i, "https://");
  const client = createHttpLibsqlClient({
    url: httpUrl,
    authToken: authToken.trim() || void 0
  });
  return wrapLibsqlClient(client, "turso", true);
}
var dbInstance = null;
var dbInitPromise = null;
var migrationPromise = null;
async function resolveDb() {
  if (dbInstance) return dbInstance;
  if (dbInitPromise) return dbInitPromise;
  dbInitPromise = (async () => {
    const tursoUrl = (process.env.TURSO_DATABASE_URL || "").trim();
    const tursoToken = (process.env.TURSO_AUTH_TOKEN || "").trim();
    if (tursoUrl) {
      dbInstance = createTursoClient(tursoUrl, tursoToken);
      return dbInstance;
    }
    if (process.env.VERCEL) {
      console.warn(
        "[H\xF4tel C\xE9sar\xE9e DB] WARNING: TURSO_DATABASE_URL is not configured on Vercel. Falling back to ephemeral /tmp SQLite."
      );
    }
    const driver = process.env.VERCEL ? "ephemeral_tmp" : "local_sqlite";
    let fileReady = false;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fileReady = true;
    } catch (dirErr) {
      console.warn("[H\xF4tel C\xE9sar\xE9e DB] Could not prepare data dir, using in-memory SQLite:", dirErr);
    }
    try {
      const sqliteSpec = ["node", "sqlite"].join(":");
      const sqliteMod = await import(sqliteSpec);
      const DatabaseSyncCtor = sqliteMod?.DatabaseSync;
      if (DatabaseSyncCtor) {
        const nativeDb = new DatabaseSyncCtor(fileReady ? DB_PATH : ":memory:");
        try {
          if (fileReady) nativeDb.exec("PRAGMA journal_mode = WAL;");
          nativeDb.exec("PRAGMA foreign_keys = ON;");
        } catch {
        }
        dbInstance = createLocalSqliteClient(nativeDb, driver);
        return dbInstance;
      }
    } catch (sqliteErr) {
      console.warn(
        "[H\xF4tel C\xE9sar\xE9e DB] Built-in node:sqlite unavailable on this runtime; falling back to @libsql/client:",
        sqliteErr?.message || sqliteErr
      );
    }
    const libsqlMod = await import("@libsql/client");
    const url = fileReady ? `file:${DB_PATH}` : ":memory:";
    const localClient = libsqlMod.createClient({ url });
    try {
      await localClient.execute("PRAGMA foreign_keys = ON");
    } catch {
    }
    dbInstance = wrapLibsqlClient(localClient, driver, driver === "local_sqlite");
    return dbInstance;
  })().catch((err) => {
    dbInitPromise = null;
    throw err;
  });
  return dbInitPromise;
}
function getDb() {
  if (dbInstance) return dbInstance;
  const tursoUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const tursoToken = (process.env.TURSO_AUTH_TOKEN || "").trim();
  if (tursoUrl) {
    dbInstance = createTursoClient(tursoUrl, tursoToken);
    return dbInstance;
  }
  throw new Error("Database not initialized yet \u2014 ensure initDb() is awaited before calling getDb().");
}
function getDbStatus() {
  if (!dbInstance) {
    return { driver: "initializing", persistent: false };
  }
  return {
    driver: dbInstance.driver,
    persistent: dbInstance.persistent
  };
}
async function initDb() {
  const db = await resolveDb();
  if (!migrationPromise) {
    migrationPromise = runMigrations(db).catch((err) => {
      migrationPromise = null;
      throw err;
    });
  }
  await migrationPromise;
  return db;
}
var SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'receptionist',
    permissions_json TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1,
    last_login_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    ip_address TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS revoked_sessions (
    sid TEXT PRIMARY KEY,
    expires_at TEXT NOT NULL,
    revoked_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS room_types (
    slug TEXT PRIMARY KEY,
    editorial_index TEXT NOT NULL DEFAULT '01',
    category TEXT NOT NULL DEFAULT 'double',
    name_en TEXT NOT NULL,
    name_fr TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    subtitle_en TEXT NOT NULL DEFAULT '',
    subtitle_fr TEXT NOT NULL DEFAULT '',
    subtitle_ar TEXT NOT NULL DEFAULT '',
    summary_en TEXT NOT NULL DEFAULT '',
    summary_fr TEXT NOT NULL DEFAULT '',
    summary_ar TEXT NOT NULL DEFAULT '',
    description_en TEXT NOT NULL DEFAULT '',
    description_fr TEXT NOT NULL DEFAULT '',
    description_ar TEXT NOT NULL DEFAULT '',
    view_en TEXT NOT NULL DEFAULT '',
    view_fr TEXT NOT NULL DEFAULT '',
    view_ar TEXT NOT NULL DEFAULT '',
    base_price REAL NOT NULL DEFAULT 0,
    weekend_price REAL,
    min_stay INTEGER NOT NULL DEFAULT 1,
    max_stay INTEGER NOT NULL DEFAULT 30,
    max_guests INTEGER NOT NULL DEFAULT 2,
    beds_en TEXT NOT NULL DEFAULT '1 Double Bed',
    beds_fr TEXT NOT NULL DEFAULT '1 Lit Double',
    beds_ar TEXT NOT NULL DEFAULT '\u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C \u0648\u0627\u062D\u062F',
    size_sqm INTEGER NOT NULL DEFAULT 0,
    rate_confirmed INTEGER NOT NULL DEFAULT 0,
    primary_photo_id TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    gallery_json TEXT NOT NULL DEFAULT '[]',
    highlights_json TEXT NOT NULL DEFAULT '[]',
    amenities_json TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_number TEXT NOT NULL UNIQUE,
    floor INTEGER NOT NULL DEFAULT 1,
    room_type_slug TEXT NOT NULL REFERENCES room_types(slug) ON DELETE RESTRICT,
    wing TEXT NOT NULL DEFAULT 'Fa\xE7ade Place Romaine',
    status TEXT NOT NULL DEFAULT 'Available',
    housekeeping_status TEXT NOT NULL DEFAULT 'Clean',
    is_blocked INTEGER NOT NULL DEFAULT 0,
    blocked_reason TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pricing_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    room_type_slug TEXT REFERENCES room_types(slug) ON DELETE CASCADE,
    rule_type TEXT NOT NULL DEFAULT 'seasonal',
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    price_override REAL,
    discount_percent REAL,
    min_stay INTEGER DEFAULT 1,
    max_stay INTEGER DEFAULT 30,
    is_active INTEGER NOT NULL DEFAULT 1,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS guests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '',
    nationality TEXT NOT NULL DEFAULT 'Alg\xE9rienne',
    id_type TEXT NOT NULL DEFAULT 'Carte Nationale',
    id_number TEXT NOT NULL DEFAULT '',
    vip_tier TEXT NOT NULL DEFAULT 'Standard',
    preferences TEXT NOT NULL DEFAULT '',
    special_requests TEXT NOT NULL DEFAULT '',
    internal_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    guest_id INTEGER NOT NULL REFERENCES guests(id) ON DELETE RESTRICT,
    room_type_slug TEXT NOT NULL REFERENCES room_types(slug) ON DELETE RESTRICT,
    room_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
    check_in TEXT NOT NULL,
    check_out TEXT NOT NULL,
    nights INTEGER NOT NULL,
    adults INTEGER NOT NULL DEFAULT 2,
    children INTEGER NOT NULL DEFAULT 0,
    addons_json TEXT NOT NULL DEFAULT '[]',
    promo_code TEXT DEFAULT '',
    discount_amount REAL NOT NULL DEFAULT 0,
    room_subtotal REAL NOT NULL DEFAULT 0,
    addons_subtotal REAL NOT NULL DEFAULT 0,
    tax_amount REAL NOT NULL DEFAULT 0,
    extra_charges REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'Unpaid',
    payment_preference TEXT NOT NULL DEFAULT 'on_site',
    status TEXT NOT NULL DEFAULT 'Pending',
    source TEXT NOT NULL DEFAULT 'Website',
    locale TEXT NOT NULL DEFAULT 'fr',
    special_requests TEXT NOT NULL DEFAULT '',
    arrival_notes TEXT NOT NULL DEFAULT '',
    rejection_reason TEXT NOT NULL DEFAULT '',
    idempotency_key TEXT NOT NULL DEFAULT '',
    checked_in_at TEXT,
    checked_out_at TEXT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reservation_charges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Service',
    amount REAL NOT NULL,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reservation_id INTEGER REFERENCES reservations(id) ON DELETE SET NULL,
    guest_id INTEGER REFERENCES guests(id) ON DELETE SET NULL,
    type TEXT NOT NULL DEFAULT 'Payment',
    category TEXT NOT NULL DEFAULT 'Accommodation',
    amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'DZD',
    method TEXT NOT NULL DEFAULT 'Cash',
    status TEXT NOT NULL DEFAULT 'Completed',
    reference_code TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS housekeeping_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    task_type TEXT NOT NULL DEFAULT 'Cleaning',
    priority TEXT NOT NULL DEFAULT 'Normal',
    status TEXT NOT NULL DEFAULT 'Pending',
    assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT '',
    due_date TEXT,
    completed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS hotel_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name_en TEXT NOT NULL,
    name_fr TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    category TEXT NOT NULL,
    description_en TEXT NOT NULL DEFAULT '',
    description_fr TEXT NOT NULL DEFAULT '',
    description_ar TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL DEFAULT 0,
    billing TEXT NOT NULL DEFAULT 'per_stay',
    is_offered INTEGER NOT NULL DEFAULT 1,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    schedule TEXT NOT NULL DEFAULT 'Sur confirmation',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS service_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_id INTEGER NOT NULL REFERENCES hotel_services(id) ON DELETE CASCADE,
    reservation_id INTEGER REFERENCES reservations(id) ON DELETE SET NULL,
    room_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
    guest_name TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Requested',
    assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS dining_venues (
    id TEXT PRIMARY KEY,
    editorial_index TEXT NOT NULL DEFAULT '01',
    venue_type TEXT NOT NULL DEFAULT 'restaurant',
    name_en TEXT NOT NULL,
    name_fr TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    setting_en TEXT NOT NULL DEFAULT '',
    setting_fr TEXT NOT NULL DEFAULT '',
    setting_ar TEXT NOT NULL DEFAULT '',
    description_en TEXT NOT NULL DEFAULT '',
    description_fr TEXT NOT NULL DEFAULT '',
    description_ar TEXT NOT NULL DEFAULT '',
    hours_en TEXT NOT NULL DEFAULT '',
    hours_fr TEXT NOT NULL DEFAULT '',
    hours_ar TEXT NOT NULL DEFAULT '',
    menu_note_en TEXT NOT NULL DEFAULT '',
    menu_note_fr TEXT NOT NULL DEFAULT '',
    menu_note_ar TEXT NOT NULL DEFAULT '',
    menu_categories_json TEXT NOT NULL DEFAULT '[]',
    hours_confirmed INTEGER NOT NULL DEFAULT 0,
    photo_id TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS event_spaces (
    id TEXT PRIMARY KEY,
    name_en TEXT NOT NULL,
    name_fr TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'conference',
    description_en TEXT NOT NULL DEFAULT '',
    description_fr TEXT NOT NULL DEFAULT '',
    description_ar TEXT NOT NULL DEFAULT '',
    setup_options_json TEXT NOT NULL DEFAULT '[]',
    capacity_note_en TEXT NOT NULL DEFAULT '',
    capacity_note_fr TEXT NOT NULL DEFAULT '',
    capacity_note_ar TEXT NOT NULL DEFAULT '',
    capacity_confirmed INTEGER NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS event_inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    space_id TEXT DEFAULT '',
    event_type TEXT NOT NULL DEFAULT 'Conference',
    organization TEXT NOT NULL DEFAULT '',
    contact_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    event_date TEXT NOT NULL DEFAULT '',
    estimated_guests INTEGER NOT NULL DEFAULT 20,
    setup_style TEXT NOT NULL DEFAULT '',
    catering_needed INTEGER NOT NULL DEFAULT 0,
    details TEXT NOT NULL DEFAULT '',
    locale TEXT NOT NULL DEFAULT 'fr',
    status TEXT NOT NULL DEFAULT 'New',
    staff_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS promotions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title_en TEXT NOT NULL,
    title_fr TEXT NOT NULL,
    title_ar TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    description_en TEXT NOT NULL DEFAULT '',
    description_fr TEXT NOT NULL DEFAULT '',
    description_ar TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    discount_type TEXT NOT NULL DEFAULT 'percentage',
    discount_value REAL NOT NULL DEFAULT 10,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    applicable_rooms_json TEXT NOT NULL DEFAULT '[]',
    booking_conditions TEXT NOT NULL DEFAULT '',
    min_nights INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    show_on_website INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guest_name TEXT NOT NULL,
    guest_email TEXT NOT NULL DEFAULT '',
    reservation_reference TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    title TEXT NOT NULL DEFAULT '',
    comment TEXT NOT NULL,
    reply TEXT NOT NULL DEFAULT '',
    replied_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    replied_at TEXT,
    is_featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS cms_content (
    section_key TEXT PRIMARY KEY,
    draft_json TEXT NOT NULL,
    published_json TEXT NOT NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    published_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS gallery_items (
    id TEXT PRIMARY KEY,
    src TEXT NOT NULL,
    figure_number TEXT NOT NULL DEFAULT '01',
    category TEXT NOT NULL DEFAULT 'architecture',
    aspect TEXT NOT NULL DEFAULT 'landscape',
    alt_en TEXT NOT NULL DEFAULT '',
    alt_fr TEXT NOT NULL DEFAULT '',
    alt_ar TEXT NOT NULL DEFAULT '',
    caption_en TEXT NOT NULL DEFAULT '',
    caption_fr TEXT NOT NULL DEFAULT '',
    caption_ar TEXT NOT NULL DEFAULT '',
    location_en TEXT NOT NULL DEFAULT '',
    location_fr TEXT NOT NULL DEFAULT '',
    location_ar TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_visible INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'general',
    message TEXT NOT NULL,
    locale TEXT NOT NULL DEFAULT 'fr',
    status TEXT NOT NULL DEFAULT 'New',
    staff_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL DEFAULT 'info',
    severity TEXT NOT NULL DEFAULT 'info',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link_module TEXT NOT NULL DEFAULT 'dashboard',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    user_name TEXT NOT NULL DEFAULT 'System',
    user_role TEXT NOT NULL DEFAULT 'system',
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL DEFAULT '',
    entity_id TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS hotel_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ai_conversations (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL DEFAULT 'text',
    language TEXT NOT NULL DEFAULT 'fr',
    status TEXT NOT NULL DEFAULT 'Active',
    category TEXT NOT NULL DEFAULT 'General',
    provider_mode TEXT NOT NULL DEFAULT 'grounded',
    booking_initiated INTEGER NOT NULL DEFAULT 0,
    booking_reference TEXT NOT NULL DEFAULT '',
    handover_requested INTEGER NOT NULL DEFAULT 0,
    handover_ticket_id TEXT NOT NULL DEFAULT '',
    message_count INTEGER NOT NULL DEFAULT 0,
    error_count INTEGER NOT NULL DEFAULT 0,
    avg_response_ms INTEGER NOT NULL DEFAULT 0,
    last_user_preview TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ai_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    modality TEXT NOT NULL DEFAULT 'text',
    content TEXT NOT NULL,
    tools_json TEXT NOT NULL DEFAULT '[]',
    response_ms INTEGER NOT NULL DEFAULT 0,
    had_error INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ai_faqs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'General',
    question_en TEXT NOT NULL,
    question_fr TEXT NOT NULL,
    question_ar TEXT NOT NULL,
    answer_en TEXT NOT NULL,
    answer_fr TEXT NOT NULL,
    answer_ar TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS concierge_handovers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id TEXT NOT NULL UNIQUE,
    conversation_id TEXT NOT NULL DEFAULT '',
    guest_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL DEFAULT 'Assistance G\xE9n\xE9rale',
    details TEXT NOT NULL,
    urgency TEXT NOT NULL DEFAULT 'Normal',
    source TEXT NOT NULL DEFAULT 'AI Concierge',
    status TEXT NOT NULL DEFAULT 'Open',
    staff_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_reservations_dates ON reservations(check_in, check_out);
  CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
  CREATE INDEX IF NOT EXISTS idx_reservations_guest ON reservations(guest_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_idempotency
    ON reservations(idempotency_key) WHERE idempotency_key != '';
  CREATE INDEX IF NOT EXISTS idx_payments_reservation ON payments(reservation_id);
  CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at);
  CREATE INDEX IF NOT EXISTS idx_housekeeping_status ON housekeeping_tasks(status);
  CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at);
  CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries(status);
  CREATE INDEX IF NOT EXISTS idx_event_inquiries_status ON event_inquiries(status);
  CREATE INDEX IF NOT EXISTS idx_ai_conv_updated ON ai_conversations(updated_at);
  CREATE INDEX IF NOT EXISTS idx_ai_msg_conv ON ai_messages(conversation_id);
  CREATE INDEX IF NOT EXISTS idx_handovers_status ON concierge_handovers(status);
`;
async function runMigrations(db) {
  await db.exec(SCHEMA_SQL);
}

// server/auth.ts
import crypto from "node:crypto";
var SESSION_COOKIE_NAME = "cs_admin_session";
var SESSION_TTL_HOURS = 24 * 7;
var SESSION_TTL_SECONDS = SESSION_TTL_HOURS * 3600;
var SESSION_RENEWAL_INTERVAL_SECONDS = 6 * 3600;
var ALL_PERMISSIONS = [
  "dashboard.view",
  "reservations.view",
  "reservations.manage",
  "rooms.view",
  "rooms.manage",
  "pricing.manage",
  "guests.view",
  "guests.manage",
  "checkin.manage",
  "housekeeping.view",
  "housekeeping.manage",
  "services.view",
  "services.manage",
  "events.view",
  "events.manage",
  "promotions.manage",
  "reviews.manage",
  "finance.view",
  "finance.manage",
  "reports.view",
  "staff.manage",
  "cms.manage",
  "media.manage",
  "notifications.view",
  "logs.view",
  "settings.manage",
  "ai.view",
  "ai.manage"
];
var ROLE_DEFAULT_PERMISSIONS = {
  super_admin: [...ALL_PERMISSIONS],
  hotel_manager: ALL_PERMISSIONS.filter((p) => p !== "staff.manage"),
  receptionist: [
    "dashboard.view",
    "reservations.view",
    "reservations.manage",
    "rooms.view",
    "guests.view",
    "guests.manage",
    "checkin.manage",
    "housekeeping.view",
    "services.view",
    "services.manage",
    "events.view",
    "finance.view",
    "finance.manage",
    "notifications.view",
    "ai.view"
  ],
  reservation_manager: [
    "dashboard.view",
    "reservations.view",
    "reservations.manage",
    "rooms.view",
    "pricing.manage",
    "guests.view",
    "guests.manage",
    "events.view",
    "events.manage",
    "promotions.manage",
    "reviews.manage",
    "reports.view",
    "notifications.view",
    "ai.view"
  ],
  housekeeping_staff: [
    "dashboard.view",
    "rooms.view",
    "housekeeping.view",
    "housekeeping.manage",
    "notifications.view"
  ],
  accountant: [
    "dashboard.view",
    "reservations.view",
    "guests.view",
    "finance.view",
    "finance.manage",
    "reports.view",
    "notifications.view",
    "logs.view"
  ],
  custom: ["dashboard.view", "notifications.view"]
};
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}
function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function passwordFingerprint(passwordHash) {
  return crypto.createHash("sha256").update(String(passwordHash || "")).digest("hex").slice(0, 16);
}
function getSigningKey() {
  const explicit = (process.env.CESAREE_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET || process.env.SESSION_SECRET || "").trim();
  if (explicit.length >= 16) {
    return crypto.createHash("sha256").update(`cesaree-session-v2:explicit:${explicit}`).digest();
  }
  const material = [
    "hotel-cesaree-cherchell-pms-session-signing-v2",
    process.env.VERCEL_PROJECT_ID || "",
    process.env.ADMIN_INITIAL_PASSWORD || "Cesaree@2026!",
    process.env.STAFF_INITIAL_PASSWORD || "CesareeStaff@2026!"
  ].join("|");
  return crypto.createHash("sha256").update(material).digest();
}
function signPayload(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningKey()).update(`v2.${encoded}`).digest("base64url");
  return `v2.${encoded}.${sig}`;
}
function verifySignedToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || parts[0] !== "v2") {
    return { ok: false, reason: "invalid" };
  }
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return { ok: false, reason: "invalid" };
  const expectedSig = crypto.createHmac("sha256", getSigningKey()).update(`v2.${encoded}`).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: "invalid" };
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (!payload || payload.v !== 2 || typeof payload.sid !== "string" || !payload.sid || typeof payload.email !== "string" || !payload.email || typeof payload.exp !== "number" || typeof payload.iat !== "number") {
    return { ok: false, reason: "invalid" };
  }
  const nowSec = Math.floor(Date.now() / 1e3);
  if (nowSec >= payload.exp) {
    return { ok: false, reason: "expired" };
  }
  return { ok: true, payload };
}
function isSecureRequest(req) {
  if (process.env.VERCEL) return true;
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  if (forwardedProto === "https") return true;
  if (req.secure) return true;
  const host = String(req.headers.host || "").toLowerCase();
  const isLocalHost = host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
  return process.env.NODE_ENV === "production" && !isLocalHost;
}
function setSessionCookie(req, res, token, maxAgeSeconds) {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`
  ];
  if (secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}
function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}
function resolvePermissions(role, permissionsJson) {
  if (role === "super_admin") return [...ALL_PERMISSIONS];
  try {
    const parsed = JSON.parse(permissionsJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (p) => ALL_PERMISSIONS.includes(p)
      );
    }
  } catch {
  }
  return ROLE_DEFAULT_PERMISSIONS[role in ROLE_DEFAULT_PERMISSIONS ? role : "custom"];
}
function buildAuthUser(row) {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    permissions: resolvePermissions(row.role, row.permissions_json),
    is_active: row.is_active,
    last_login_at: row.last_login_at
  };
}
async function issueSignedSession(userRow, req, res, options) {
  const db = getDb();
  const sid = options?.sid || crypto.randomBytes(16).toString("hex");
  const nowSec = Math.floor(Date.now() / 1e3);
  const expSec = nowSec + SESSION_TTL_SECONDS;
  const expiresAt = new Date(expSec * 1e3).toISOString();
  const issuedAt = new Date(nowSec * 1e3).toISOString();
  const payload = {
    v: 2,
    sid,
    uid: userRow.id,
    email: String(userRow.email).trim().toLowerCase(),
    role: userRow.role,
    iat: nowSec,
    exp: expSec,
    ...db.persistent ? { pver: passwordFingerprint(userRow.password_hash) } : {}
  };
  const token = signPayload(payload);
  const tokenHash = hashSessionToken(sid);
  try {
    await db.prepare(
      `INSERT INTO sessions (token_hash, user_id, expires_at, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(token_hash) DO UPDATE SET
           expires_at = excluded.expires_at,
           ip_address = excluded.ip_address,
           user_agent = excluded.user_agent`
    ).run(
      tokenHash,
      userRow.id,
      expiresAt,
      req.ip || "",
      String(req.headers["user-agent"] || "").slice(0, 200)
    );
    if (options?.updateLastLogin) {
      await db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(userRow.id);
    }
  } catch (err) {
    console.error("[cesaree-auth] session write failed:", err);
  }
  setSessionCookie(req, res, token, SESSION_TTL_SECONDS);
  return {
    token,
    session: { sid, issuedAt, expiresAt, refreshed: Boolean(options?.sid) }
  };
}
async function createSession(userId, req, res) {
  const db = getDb();
  const row = await db.prepare(`SELECT id, email, role, password_hash FROM users WHERE id = ? LIMIT 1`).get(userId);
  if (!row) {
    throw new Error("Cannot create session for unknown user");
  }
  return issueSignedSession(row, req, res, { updateLastLogin: true });
}
async function destroySession(req, res) {
  const db = getDb();
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (token) {
    const verified = verifySignedToken(token);
    if (verified.ok) {
      const { sid, exp } = verified.payload;
      try {
        await db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashSessionToken(sid));
        await db.prepare(`INSERT OR REPLACE INTO revoked_sessions (sid, expires_at) VALUES (?, ?)`).run(sid, new Date(exp * 1e3).toISOString());
      } catch (err) {
        console.error("[cesaree-auth] revoke failed:", err);
      }
    }
  }
  setSessionCookie(req, res, "", 0);
}
async function verifySessionRequest(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) {
    return { user: null, session: null, reason: "missing" };
  }
  const verified = verifySignedToken(token);
  if (!verified.ok) {
    return { user: null, session: null, reason: verified.reason };
  }
  const { payload } = verified;
  const db = getDb();
  const revoked = await db.prepare(`SELECT sid FROM revoked_sessions WHERE sid = ? LIMIT 1`).get(payload.sid);
  if (revoked) {
    return { user: null, session: null, reason: "revoked" };
  }
  const userRow = await db.prepare(
    `SELECT id, full_name, email, phone, password_hash, role, permissions_json, is_active, last_login_at
       FROM users
       WHERE LOWER(email) = ?
       LIMIT 1`
  ).get(payload.email.toLowerCase());
  if (!userRow) {
    return { user: null, session: null, reason: "invalid" };
  }
  if (!userRow.is_active) {
    return { user: null, session: null, reason: "inactive" };
  }
  if (db.persistent && payload.pver && payload.pver !== passwordFingerprint(userRow.password_hash)) {
    return { user: null, session: null, reason: "revoked" };
  }
  const user = buildAuthUser(userRow);
  const nowSec = Math.floor(Date.now() / 1e3);
  let session = {
    sid: payload.sid,
    issuedAt: new Date(payload.iat * 1e3).toISOString(),
    expiresAt: new Date(payload.exp * 1e3).toISOString()
  };
  if (res && nowSec - payload.iat >= SESSION_RENEWAL_INTERVAL_SECONDS) {
    const renewed = await issueSignedSession(userRow, req, res, { sid: payload.sid });
    session = renewed.session;
  }
  return { user, session };
}
async function authenticateRequest(req, res) {
  const result = await verifySessionRequest(req, res);
  if (result.user) {
    req.user = result.user;
    req.sessionInfo = result.session ?? void 0;
  }
  return result.user;
}
async function requireAuth(req, res, next) {
  const result = await verifySessionRequest(req, res);
  if (!result.user) {
    const code = result.reason === "expired" ? "SESSION_EXPIRED" : result.reason === "revoked" ? "SESSION_REVOKED" : result.reason === "inactive" ? "ACCOUNT_DISABLED" : "UNAUTHORIZED";
    res.status(401).json({
      error: code === "SESSION_EXPIRED" ? "Votre session a expir\xE9. Veuillez vous reconnecter." : code === "ACCOUNT_DISABLED" ? "Ce compte collaborateur est d\xE9sactiv\xE9." : "Authentification requise.",
      code
    });
    return;
  }
  req.user = result.user;
  req.sessionInfo = result.session ?? void 0;
  next();
}
function requirePermission(...permissions) {
  return async (req, res, next) => {
    const result = await verifySessionRequest(req, res);
    if (!result.user) {
      res.status(401).json({ error: "Authentification requise.", code: "UNAUTHORIZED" });
      return;
    }
    req.user = result.user;
    req.sessionInfo = result.session ?? void 0;
    if (result.user.role === "super_admin") {
      next();
      return;
    }
    const allowed = permissions.some((p) => result.user.permissions.includes(p));
    if (!allowed) {
      res.status(403).json({
        error: "Vous ne disposez pas des droits n\xE9cessaires pour cette action.",
        code: "FORBIDDEN"
      });
      return;
    }
    next();
  };
}
async function createNotification(input) {
  try {
    const db = getDb();
    await db.prepare(
      `INSERT INTO notifications (type, severity, title, message, link_module)
         VALUES (?, ?, ?, ?, ?)`
    ).run(
      input.type || "info",
      input.severity || "info",
      input.title,
      input.message,
      input.linkModule || "dashboard"
    );
  } catch (err) {
    console.error("[cesaree-notifications] insert failed:", err);
  }
}
async function logActivity(input) {
  try {
    const db = getDb();
    await db.prepare(
      `INSERT INTO activity_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.user?.id ?? null,
      input.user?.full_name || "Syst\xE8me",
      input.user?.role || "system",
      input.action,
      input.entityType || "",
      String(input.entityId ?? ""),
      input.details || "",
      input.ip || ""
    );
  } catch (err) {
    console.error("[cesaree-audit] log failed:", err);
  }
}

// src/lib/promotions.ts
var PLACEHOLDER_CODES = /* @__PURE__ */ new Set(["TEST", "DEMO", "SAMPLE", "DEBUG", "FAKE", "DUMMY", "LOREM"]);
function isPlaceholderOrTestPromoCode(code) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean || clean.length < 3) return true;
  return PLACEHOLDER_CODES.has(clean);
}

// server/helpers.ts
function getAlgiersToday() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return formatter.format(/* @__PURE__ */ new Date());
}
function addDays(dateStr, days) {
  const d = /* @__PURE__ */ new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function diffDays(startStr, endStr) {
  const start = (/* @__PURE__ */ new Date(`${startStr}T00:00:00Z`)).getTime();
  const end = (/* @__PURE__ */ new Date(`${endStr}T00:00:00Z`)).getTime();
  return Math.max(0, Math.round((end - start) / 864e5));
}
var DEFAULT_CESAREE_SETTINGS = {
  hotelName: "H\xF4tel C\xE9sar\xE9e",
  legalName: "H\xF4tel C\xE9sar\xE9e \u2014 Cherchell, Wilaya de Tipasa",
  motto: "Histoire et Culture",
  tagline: {
    fr: "Un s\xE9jour intemporel au c\u0153ur de Cherchell",
    en: "A timeless stay in the heart of Cherchell",
    ar: "\u0625\u0642\u0627\u0645\u0629 \u062E\u0627\u0644\u062F\u0629 \u0641\u064A \u0642\u0644\u0628 \u0634\u0631\u0634\u0627\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629"
  },
  address: {
    fr: "Rue Abdelhak Noufi, Centre-ville, 42002 Cherchell, Wilaya de Tipasa, Alg\xE9rie",
    en: "Rue Abdelhak Noufi, City Center, 42002 Cherchell, Tipasa Province, Algeria",
    ar: "\u0634\u0627\u0631\u0639 \u0639\u0628\u062F \u0627\u0644\u062D\u0642 \u0646\u0648\u0641\u064A\u060C \u0648\u0633\u0637 \u0627\u0644\u0645\u062F\u064A\u0646\u0629\u060C 42002 \u0634\u0631\u0634\u0627\u0644\u060C \u0648\u0644\u0627\u064A\u0629 \u062A\u064A\u0628\u0627\u0632\u0629\u060C \u0627\u0644\u062C\u0632\u0627\u0626\u0631"
  },
  coordinates: "36.6064\xB0 N, 2.1876\xB0 E",
  googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=36.6064,2.1876",
  phone: "+213 24 33 34 39",
  email: "",
  whatsapp: "",
  facebookUrl: "",
  instagramUrl: "",
  currency: "DZD",
  timezone: "Africa/Algiers",
  taxRatePercent: 9,
  checkInTime: "14:00",
  checkOutTime: "12:00",
  receptionHours: {
    fr: "R\xE9ception 24h/24 \xB7 Arriv\xE9e d\xE8s 14h00 \xB7 D\xE9part jusqu\u2019\xE0 12h00 (modifiable par la direction)",
    en: "24-hour reception \xB7 Check-in from 14:00 \xB7 Check-out until 12:00 (editable by management)",
    ar: "\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0645\u0641\u062A\u0648\u062D 24 \u0633\u0627\u0639\u0629 \xB7 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0648\u0635\u0648\u0644 \u0645\u0646 14:00 \xB7 \u0627\u0644\u0645\u063A\u0627\u062F\u0631\u0629 \u062D\u062A\u0649 12:00 (\u0642\u0627\u0628\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629)"
  },
  reservationPolicy: {
    fr: "Chaque demande de r\xE9servation est v\xE9rifi\xE9e en temps r\xE9el selon la disponibilit\xE9 de l\u2019\xE9tablissement. Le r\xE8glement s\u2019effectue sur place \xE0 la r\xE9ception lors de l\u2019arriv\xE9e, sauf dispositif sp\xE9cifique communiqu\xE9 par la direction.",
    en: "Every reservation request is verified against live hotel availability. Settlement takes place on arrival at reception unless otherwise arranged by hotel management.",
    ar: "\u064A\u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0643\u0644 \u0637\u0644\u0628 \u062D\u062C\u0632 \u0645\u0628\u0627\u0634\u0631\u0629 \u0648\u0641\u0642 \u0627\u0644\u062A\u0648\u0641\u0631 \u0627\u0644\u0641\u0639\u0644\u064A \u0644\u0644\u063A\u0631\u0641. \u064A\u064F\u0633\u062F\u062F \u0627\u0644\u0645\u0628\u0644\u063A \u0641\u064A \u0645\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0639\u0646\u062F \u0627\u0644\u0648\u0635\u0648\u0644 \u0645\u0627 \u0644\u0645 \u062A\u064F\u0639\u062A\u0645\u062F \u062A\u0631\u062A\u064A\u0628\u0627\u062A \u0623\u062E\u0631\u0649 \u0645\u0646 \u0637\u0631\u0641 \u0627\u0644\u0625\u062F\u0627\u0631\u0629."
  },
  cancellationPolicy: {
    fr: "Annulation ou modification gratuite jusqu\u2019\xE0 48 heures avant la date d\u2019arriv\xE9e pr\xE9vue. Pour tout ajustement de derni\xE8re minute, veuillez contacter directement la r\xE9ception de l\u2019H\xF4tel C\xE9sar\xE9e.",
    en: "Complimentary cancellation or date modification up to 48 hours before scheduled arrival. For last-minute adjustments, please contact H\xF4tel C\xE9sar\xE9e reception directly.",
    ar: "\u0625\u0644\u063A\u0627\u0621 \u0623\u0648 \u062A\u0639\u062F\u064A\u0644 \u0645\u062C\u0627\u0646\u064A \u062D\u062A\u0649 48 \u0633\u0627\u0639\u0629 \u0642\u0628\u0644 \u0645\u0648\u0639\u062F \u0627\u0644\u0648\u0635\u0648\u0644 \u0627\u0644\u0645\u0642\u0631\u0631. \u0644\u0623\u064A \u062A\u0639\u062F\u064A\u0644 \u0645\u062A\u0623\u062E\u0631\u060C \u064A\u0631\u062C\u0649 \u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0639 \u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A."
  },
  privacyPolicy: {
    fr: "Les coordonn\xE9es transmises lors d\u2019une r\xE9servation ou d\u2019une demande d\u2019\xE9v\xE9nement sont utilis\xE9es exclusivement par l\u2019H\xF4tel C\xE9sar\xE9e pour assurer votre accueil et ne sont jamais c\xE9d\xE9es \xE0 des tiers.",
    en: "Contact details submitted during a stay reservation or event inquiry are used solely by H\xF4tel C\xE9sar\xE9e to coordinate your welcome and are never shared with third parties.",
    ar: "\u062A\u064F\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0642\u062F\u0645\u0629 \u0639\u0646\u062F \u0627\u0644\u062D\u062C\u0632 \u0623\u0648 \u0637\u0644\u0628 \u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0627\u062A \u062D\u0635\u0631\u064A\u0627\u064B \u0645\u0646 \u0637\u0631\u0641 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0644\u062A\u0646\u0638\u064A\u0645 \u0627\u0633\u062A\u0642\u0628\u0627\u0644\u0643\u0645 \u0648\u0644\u0627 \u062A\u062A\u0645 \u0645\u0634\u0627\u0631\u0643\u062A\u0647\u0627 \u0645\u0639 \u0623\u064A \u062C\u0647\u0629 \u062E\u0627\u0631\u062C\u064A\u0629."
  },
  websiteIntegration: {
    onlineBookingEnabled: true,
    autoConfirmWebsiteBookings: false,
    showPublicRates: true,
    showPromotionsOnWebsite: true,
    showTestimonialsOnWebsite: true
  }
};
async function getHotelSettings(exec = getDb()) {
  const row = await exec.prepare(`SELECT value_json FROM hotel_settings WHERE key = 'general'`).get();
  if (!row) return DEFAULT_CESAREE_SETTINGS;
  try {
    const parsed = JSON.parse(row.value_json);
    return {
      ...DEFAULT_CESAREE_SETTINGS,
      ...parsed,
      tagline: { ...DEFAULT_CESAREE_SETTINGS.tagline, ...parsed.tagline || {} },
      address: { ...DEFAULT_CESAREE_SETTINGS.address, ...parsed.address || {} },
      receptionHours: {
        ...DEFAULT_CESAREE_SETTINGS.receptionHours,
        ...parsed.receptionHours || {}
      },
      reservationPolicy: {
        ...DEFAULT_CESAREE_SETTINGS.reservationPolicy,
        ...parsed.reservationPolicy || {}
      },
      cancellationPolicy: {
        ...DEFAULT_CESAREE_SETTINGS.cancellationPolicy,
        ...parsed.cancellationPolicy || {}
      },
      privacyPolicy: {
        ...DEFAULT_CESAREE_SETTINGS.privacyPolicy,
        ...parsed.privacyPolicy || {}
      },
      websiteIntegration: {
        ...DEFAULT_CESAREE_SETTINGS.websiteIntegration,
        ...parsed.websiteIntegration || {}
      }
    };
  } catch {
    return DEFAULT_CESAREE_SETTINGS;
  }
}
async function findAvailableRooms(roomTypeSlug, checkIn, checkOut, excludeReservationId, exec = getDb()) {
  if (roomTypeSlug) {
    const blockedRule = await exec.prepare(
      `SELECT id FROM pricing_rules
         WHERE is_active = 1
           AND rule_type = 'block'
           AND (room_type_slug IS NULL OR room_type_slug = ?)
           AND start_date < ? AND end_date > ?
         LIMIT 1`
    ).get(roomTypeSlug, checkOut, checkIn);
    if (blockedRule) return [];
  }
  const params = [];
  let sql = `
    SELECT r.id, r.room_number, r.floor, r.room_type_slug, r.wing, r.status
    FROM rooms r
    WHERE r.is_blocked = 0
      AND r.status NOT IN ('Out of Service', 'Maintenance')
  `;
  if (roomTypeSlug) {
    sql += ` AND r.room_type_slug = ?`;
    params.push(roomTypeSlug);
  }
  sql += `
    AND r.id NOT IN (
      SELECT res.room_id
      FROM reservations res
      WHERE res.room_id IS NOT NULL
        AND res.status IN ('Pending', 'Confirmed', 'Checked In')
        AND res.check_in < ? AND res.check_out > ?
        ${excludeReservationId ? "AND res.id != ?" : ""}
    )
    ORDER BY r.floor ASC, r.room_number ASC
  `;
  params.push(checkOut, checkIn);
  if (excludeReservationId) params.push(excludeReservationId);
  return await exec.prepare(sql).all(...params);
}
async function countRemainingInventoryForType(roomTypeSlug, checkIn, checkOut, excludeReservationId, exec = getDb()) {
  const blockedRule = await exec.prepare(
    `SELECT id FROM pricing_rules
       WHERE is_active = 1
         AND rule_type = 'block'
         AND (room_type_slug IS NULL OR room_type_slug = ?)
         AND start_date < ? AND end_date > ?
       LIMIT 1`
  ).get(roomTypeSlug, checkOut, checkIn);
  if (blockedRule) return 0;
  const totalRow = await exec.prepare(
    `SELECT COUNT(*) as c FROM rooms
       WHERE room_type_slug = ?
         AND is_blocked = 0
         AND status NOT IN ('Out of Service', 'Maintenance')`
  ).get(roomTypeSlug);
  const totalOperational = Number(totalRow?.c || 0);
  const overlapRow = await exec.prepare(
    `SELECT COUNT(*) as c FROM reservations
       WHERE room_type_slug = ?
         AND status IN ('Pending', 'Confirmed', 'Checked In')
         AND check_in < ? AND check_out > ?
         ${excludeReservationId ? "AND id != ?" : ""}`
  ).get(
    ...excludeReservationId ? [roomTypeSlug, checkOut, checkIn, excludeReservationId] : [roomTypeSlug, checkOut, checkIn]
  );
  return Math.max(0, totalOperational - Number(overlapRow?.c || 0));
}
async function calculateStayQuote(params) {
  const db = getDb();
  const settings = await getHotelSettings();
  const taxRatePercent = Number(settings.taxRatePercent ?? 9);
  const currency = settings.currency || "DZD";
  const rt = await db.prepare(`SELECT * FROM room_types WHERE slug = ? AND is_active = 1`).get(params.roomSlug);
  const nights = diffDays(params.checkIn, params.checkOut);
  const emptyQuote = (validationError) => ({
    nights,
    averageNightlyRate: 0,
    roomSubtotal: 0,
    addonsSubtotal: 0,
    discountAmount: 0,
    taxRatePercent,
    taxAmount: 0,
    totalAmount: 0,
    currency,
    rateConfirmed: false,
    appliedPromo: null,
    promoStatus: "none",
    availableCount: 0,
    validationError
  });
  if (!rt) return emptyQuote("Cat\xE9gorie de chambre indisponible ou introuvable.");
  if (nights < 1) return emptyQuote("La date de d\xE9part doit \xEAtre post\xE9rieure \xE0 l\u2019arriv\xE9e.");
  if (nights < Number(rt.min_stay || 1)) {
    return emptyQuote(`S\xE9jour minimum de ${rt.min_stay} nuit(s) pour ${rt.name_fr}.`);
  }
  if (nights > Number(rt.max_stay || 30)) {
    return emptyQuote(`S\xE9jour maximum de ${rt.max_stay} nuit(s) pour ${rt.name_fr}.`);
  }
  const activeRules = await db.prepare(
    `SELECT * FROM pricing_rules
       WHERE is_active = 1
         AND rule_type != 'block'
         AND (room_type_slug IS NULL OR room_type_slug = ?)
         AND start_date <= ? AND end_date >= ?`
  ).all(rt.slug, params.checkOut, params.checkIn);
  let roomSubtotal = 0;
  for (let i = 0; i < nights; i++) {
    const nightDate = addDays(params.checkIn, i);
    const dow = (/* @__PURE__ */ new Date(`${nightDate}T00:00:00Z`)).getUTCDay();
    const isWeekend = dow === 5 || dow === 6;
    let nightlyRate = isWeekend && rt.weekend_price && Number(rt.weekend_price) > 0 ? Number(rt.weekend_price) : Number(rt.base_price);
    for (const rule of activeRules) {
      if (nightDate >= rule.start_date && nightDate <= rule.end_date) {
        if (rule.price_override && Number(rule.price_override) > 0) {
          nightlyRate = Number(rule.price_override);
        } else if (rule.discount_percent && Number(rule.discount_percent) > 0) {
          nightlyRate = Math.round(nightlyRate * (1 - Number(rule.discount_percent) / 100));
        }
      }
    }
    roomSubtotal += nightlyRate;
  }
  const addonCodes = params.addonCodes ?? [];
  let addonsSubtotal = 0;
  if (addonCodes.length > 0) {
    const enabledServices = await db.prepare(
      `SELECT code, price, billing FROM hotel_services WHERE is_enabled = 1 AND is_offered = 1`
    ).all();
    for (const code of addonCodes) {
      const svc = enabledServices.find((s) => s.code === code);
      if (svc && Number(svc.price) > 0) {
        addonsSubtotal += svc.billing === "per_night" ? Number(svc.price) * nights : Number(svc.price);
      }
    }
  }
  let discountAmount = 0;
  let appliedPromo = null;
  let promoStatus = "none";
  let promoMessage;
  let promoMinNights;
  const trimmedPromo = (params.promoCode || "").trim().toUpperCase();
  if (trimmedPromo) {
    const today = getAlgiersToday();
    const promo = await db.prepare(
      `SELECT * FROM promotions
         WHERE is_active = 1
           AND UPPER(code) = UPPER(?)
           AND start_date <= ? AND end_date >= ?`
    ).get(trimmedPromo, today, today);
    if (!promo || isPlaceholderOrTestPromoCode(String(promo.code || ""))) {
      promoStatus = "invalid_or_expired";
      promoMessage = "Ce code promotionnel est invalide, inactif ou expir\xE9.";
    } else {
      const discountType = promo.discount_type === "fixed" ? "fixed" : "percentage";
      const discountValue = Number(promo.discount_value || 0);
      const minNights = Math.max(1, Math.round(Number(promo.min_nights || 1)));
      let applicable = [];
      try {
        const parsed = JSON.parse(promo.applicable_rooms_json || "[]");
        applicable = Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        applicable = [];
      }
      if (applicable.length > 0 && !applicable.includes(rt.slug)) {
        promoStatus = "room_not_eligible";
        promoMessage = `Le code ${promo.code} s\u2019applique uniquement aux cat\xE9gories \xE9ligibles.`;
      } else if (nights < minNights) {
        promoStatus = "min_nights_not_met";
        promoMinNights = minNights;
        promoMessage = `Le code ${promo.code} requiert un s\xE9jour minimum de ${minNights} nuit(s).`;
      } else {
        discountAmount = discountType === "percentage" ? Math.round(roomSubtotal * discountValue / 100) : Math.min(roomSubtotal, Math.round(discountValue));
        promoStatus = "applied";
        appliedPromo = {
          id: Number(promo.id),
          code: String(promo.code).trim().toUpperCase(),
          titleEn: String(promo.title_en || ""),
          titleFr: String(promo.title_fr || ""),
          titleAr: String(promo.title_ar || ""),
          discountType,
          discountValue,
          discountAmount,
          minNights,
          endDate: String(promo.end_date || "")
        };
      }
    }
  }
  const taxableBase = Math.max(0, roomSubtotal - discountAmount + addonsSubtotal);
  const taxAmount = Math.round(taxableBase * taxRatePercent / 100);
  const totalAmount = taxableBase + taxAmount;
  const availableCount = await countRemainingInventoryForType(
    rt.slug,
    params.checkIn,
    params.checkOut,
    params.excludeReservationId
  );
  return {
    nights,
    averageNightlyRate: nights > 0 ? Math.round(roomSubtotal / nights) : 0,
    roomSubtotal,
    addonsSubtotal,
    discountAmount,
    taxRatePercent,
    taxAmount,
    totalAmount,
    currency,
    rateConfirmed: Boolean(rt.rate_confirmed),
    appliedPromo,
    promoStatus,
    promoMessage,
    promoMinNights,
    availableCount
  };
}
async function recalculateReservationFinancials(reservationId) {
  const db = getDb();
  const res = await db.prepare(
    `SELECT id, room_subtotal, addons_subtotal, discount_amount, tax_amount FROM reservations WHERE id = ?`
  ).get(reservationId);
  if (!res) return;
  const extraRow = await db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM reservation_charges WHERE reservation_id = ?`).get(reservationId);
  const extraCharges = Number(extraRow?.total || 0);
  const totalAmount = Math.max(
    0,
    Number(res.room_subtotal || 0) - Number(res.discount_amount || 0) + Number(res.addons_subtotal || 0) + Number(res.tax_amount || 0)
  ) + extraCharges;
  const payRow = await db.prepare(
    `SELECT
        COALESCE(SUM(CASE WHEN type IN ('Payment', 'Deposit', 'Service', 'Restaurant') AND status = 'Completed' THEN amount ELSE 0 END), 0) as received,
        COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as refunded
       FROM payments
       WHERE reservation_id = ?`
  ).get(reservationId);
  const received = Number(payRow?.received || 0);
  const refunded = Number(payRow?.refunded || 0);
  const netPaid = Math.max(0, received - refunded);
  let paymentStatus = "Unpaid";
  if (refunded > 0 && netPaid === 0) {
    paymentStatus = "Refunded";
  } else if (netPaid >= totalAmount && totalAmount > 0) {
    paymentStatus = "Paid";
  } else if (netPaid > 0) {
    paymentStatus = "Partial";
  }
  await db.prepare(
    `UPDATE reservations
       SET extra_charges = ?, total_amount = ?, paid_amount = ?, payment_status = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(extraCharges, totalAmount, netPaid, paymentStatus, reservationId);
}
async function generateReservationReference(exec = getDb()) {
  const today = getAlgiersToday();
  const yy = today.slice(2, 4);
  const mm = today.slice(5, 7);
  const dd = today.slice(8, 10);
  for (let attempt = 0; attempt < 15; attempt++) {
    const suffix = String(Math.floor(1e3 + Math.random() * 9e3));
    const ref = `CS-${yy}${mm}${dd}-${suffix}`;
    const exists = await exec.prepare(`SELECT id FROM reservations WHERE reference = ? LIMIT 1`).get(ref);
    if (!exists) return ref;
  }
  return `CS-${yy}${mm}${dd}-${Date.now().toString().slice(-4)}`;
}

// server/aiSettings.ts
import crypto2 from "node:crypto";
var DEFAULT_AI_CONCIERGE_SETTINGS = {
  enabled: true,
  voiceEnabled: true,
  supportedLanguages: ["fr", "en", "ar"],
  voiceLanguages: ["fr", "en", "ar"],
  voiceProvider: "auto",
  voiceName: "Aoede",
  speechRate: 1,
  systemInstructions: [
    "Vous repr\xE9sentez la Conciergerie de l\u2019H\xF4tel C\xE9sar\xE9e \xE0 Cherchell, Alg\xE9rie (devise : Histoire et Culture).",
    "R\xE9pondez avec \xE9l\xE9gance, sobri\xE9t\xE9 et pr\xE9cision dans la langue du visiteur (fran\xE7ais, arabe ou anglais).",
    "Appuyez-vous exclusivement sur les donn\xE9es en direct de l\u2019h\xF4tel. N\u2019inventez jamais de tarifs non confirm\xE9s, de menus, d\u2019horaires non valid\xE9s, de distances ou d\u2019\xE9v\xE9nements historiques fictifs.",
    "Pour toute r\xE9servation, v\xE9rifiez la disponibilit\xE9 en direct et rappelez que le r\xE8glement s\u2019effectue \xE0 la r\xE9ception sauf disposition contraire."
  ].join("\n"),
  knowledgeNotes: [
    "\xC9tablissement : H\xF4tel C\xE9sar\xE9e, Rue Abdelhak Noufi, centre-ville de Cherchell (Wilaya de Tipasa, Alg\xE9rie), 36.6064\xB0 N, 2.1876\xB0 E.",
    "Patrimoine : \xC9difice historique ancr\xE9 dans la m\xE9moire architecturale de Cherchell (antique C\xE9sar\xE9e de Maur\xE9tanie, h\xE9ritage du d\xE9but du XXe si\xE8cle, vers 1910), enti\xE8rement r\xE9nov\xE9 et rouvert en septembre 2024.",
    "H\xE9bergement : Chambres Balcon Vue Phare & Mer, Chambres Doubles Classiques, Chambres Twin Confort et Chambres Familiales Triples (inventaire et tarifs g\xE9r\xE9s en direct dans le PMS).",
    "Restauration & \xC9v\xE9nements : Le Restaurant C\xE9sar\xE9e (salle en marbre blanc et assises ocre), Le Caf\xE9 & Salon de Th\xE9, ainsi qu\u2019un espace configurable pour conf\xE9rences, r\xE9unions et r\xE9ceptions priv\xE9es.",
    "Sites \xE0 proximit\xE9 : Place des Martyrs (Place Romaine), Mus\xE9e Public National de Cherchell, Phare et Port de Cherchell, Th\xE9\xE2tre Romain et Thermes de l\u2019Ouest."
  ].join("\n"),
  greetings: {
    fr: {
      title: "Conciergerie H\xF4tel C\xE9sar\xE9e",
      subtitle: "Votre interlocuteur privil\xE9gi\xE9 pour les chambres, disponibilit\xE9s, la table, les \xE9v\xE9nements et la d\xE9couverte de Cherchell."
    },
    en: {
      title: "H\xF4tel C\xE9sar\xE9e Concierge",
      subtitle: "Your dedicated assistant for accommodations, live availability, dining, private events, and exploring historic Cherchell."
    },
    ar: {
      title: "\u0643\u0648\u0646\u0633\u064A\u0631\u062C \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A",
      subtitle: "\u0645\u0633\u0627\u0639\u062F\u0643\u0645 \u0627\u0644\u0634\u062E\u0635\u064A \u0644\u0644\u0627\u0633\u062A\u0639\u0644\u0627\u0645 \u0639\u0646 \u0627\u0644\u063A\u0631\u0641 \u0648\u0627\u0644\u062A\u0648\u0641\u0631 \u0627\u0644\u0641\u0648\u0631\u064A \u0648\u0627\u0644\u0645\u0637\u0639\u0645 \u0648\u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0627\u062A \u0648\u0627\u0643\u062A\u0634\u0627\u0641 \u0634\u0631\u0634\u0627\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629."
    }
  },
  suggestedQuestions: {
    fr: [
      "Quelles cat\xE9gories de chambres propose l\u2019H\xF4tel C\xE9sar\xE9e ?",
      "V\xE9rifier les disponibilit\xE9s pour ce week-end",
      "Parlez-moi de l\u2019histoire de l\u2019h\xF4tel et de Cherchell",
      "Organiser une r\xE9union ou un \xE9v\xE9nement \xE0 l\u2019h\xF4tel"
    ],
    en: [
      "Which room categories are offered at H\xF4tel C\xE9sar\xE9e?",
      "Check live availability for this weekend",
      "Tell me about the hotel\u2019s heritage and historic Cherchell",
      "Inquire about hosting a meeting or private event"
    ],
    ar: [
      "\u0645\u0627 \u0647\u064A \u0641\u0626\u0627\u062A \u0627\u0644\u063A\u0631\u0641 \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629 \u0641\u064A \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A\u061F",
      "\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062A\u0648\u0641\u0631 \u0627\u0644\u0641\u0648\u0631\u064A \u0644\u0639\u0637\u0644\u0629 \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639",
      "\u062D\u062F\u062B\u0646\u064A \u0639\u0646 \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0641\u0646\u062F\u0642 \u0648\u0645\u0639\u0627\u0644\u0645 \u0634\u0631\u0634\u0627\u0644 \u0627\u0644\u0623\u062B\u0631\u064A\u0629",
      "\u0627\u0644\u0627\u0633\u062A\u0641\u0633\u0627\u0631 \u0639\u0646 \u062A\u0646\u0638\u064A\u0645 \u0627\u062C\u062A\u0645\u0627\u0639 \u0623\u0648 \u0641\u0639\u0627\u0644\u064A\u0629 \u0641\u064A \u0627\u0644\u0641\u0646\u062F\u0642"
    ]
  },
  handoverEnabled: true,
  handoverEmail: "",
  rateLimitPerMinute: 20,
  rateLimitPerHour: 150,
  maxConversationMessages: 40
};
var VALID_LOCALES = ["fr", "en", "ar"];
var VALID_VOICES = ["Aoede", "Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
var VALID_PROVIDERS = ["auto", "gemini_live", "browser_speech"];
function sanitizeLocaleArray(input, fallback) {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input.filter(
    (l) => VALID_LOCALES.includes(l)
  );
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : fallback;
}
function sanitizeQuestions(input, fallback) {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input.map((q) => String(q || "").trim().slice(0, 140)).filter((q) => q.length >= 4).slice(0, 6);
  return cleaned.length > 0 ? cleaned : fallback;
}
function normalizeAiSettings(raw) {
  const input = raw ?? {};
  const rate = Number(input.speechRate);
  const clampedSpeechRate = Number.isFinite(rate) ? Math.round(Math.min(1.3, Math.max(0.8, rate)) * 100) / 100 : DEFAULT_AI_CONCIERGE_SETTINGS.speechRate;
  const voiceProvider = VALID_PROVIDERS.includes(input.voiceProvider) ? input.voiceProvider : DEFAULT_AI_CONCIERGE_SETTINGS.voiceProvider;
  const voiceName = VALID_VOICES.includes(input.voiceName) ? input.voiceName : DEFAULT_AI_CONCIERGE_SETTINGS.voiceName;
  return {
    enabled: input.enabled !== void 0 ? Boolean(input.enabled) : DEFAULT_AI_CONCIERGE_SETTINGS.enabled,
    voiceEnabled: input.voiceEnabled !== void 0 ? Boolean(input.voiceEnabled) : DEFAULT_AI_CONCIERGE_SETTINGS.voiceEnabled,
    supportedLanguages: sanitizeLocaleArray(
      input.supportedLanguages,
      DEFAULT_AI_CONCIERGE_SETTINGS.supportedLanguages
    ),
    voiceLanguages: sanitizeLocaleArray(
      input.voiceLanguages,
      DEFAULT_AI_CONCIERGE_SETTINGS.voiceLanguages
    ),
    voiceProvider,
    voiceName,
    speechRate: clampedSpeechRate,
    systemInstructions: typeof input.systemInstructions === "string" && input.systemInstructions.trim() ? input.systemInstructions.trim().slice(0, 4e3) : DEFAULT_AI_CONCIERGE_SETTINGS.systemInstructions,
    knowledgeNotes: typeof input.knowledgeNotes === "string" && input.knowledgeNotes.trim() ? input.knowledgeNotes.trim().slice(0, 6e3) : DEFAULT_AI_CONCIERGE_SETTINGS.knowledgeNotes,
    greetings: {
      fr: {
        title: String(input.greetings?.fr?.title || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.fr.title).slice(0, 100),
        subtitle: String(
          input.greetings?.fr?.subtitle || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.fr.subtitle
        ).slice(0, 240)
      },
      en: {
        title: String(input.greetings?.en?.title || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.en.title).slice(0, 100),
        subtitle: String(
          input.greetings?.en?.subtitle || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.en.subtitle
        ).slice(0, 240)
      },
      ar: {
        title: String(input.greetings?.ar?.title || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.ar.title).slice(0, 100),
        subtitle: String(
          input.greetings?.ar?.subtitle || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.ar.subtitle
        ).slice(0, 240)
      }
    },
    suggestedQuestions: {
      fr: sanitizeQuestions(
        input.suggestedQuestions?.fr,
        DEFAULT_AI_CONCIERGE_SETTINGS.suggestedQuestions.fr
      ),
      en: sanitizeQuestions(
        input.suggestedQuestions?.en,
        DEFAULT_AI_CONCIERGE_SETTINGS.suggestedQuestions.en
      ),
      ar: sanitizeQuestions(
        input.suggestedQuestions?.ar,
        DEFAULT_AI_CONCIERGE_SETTINGS.suggestedQuestions.ar
      )
    },
    handoverEnabled: input.handoverEnabled !== void 0 ? Boolean(input.handoverEnabled) : DEFAULT_AI_CONCIERGE_SETTINGS.handoverEnabled,
    handoverEmail: String(input.handoverEmail || "").trim().slice(0, 160),
    rateLimitPerMinute: Math.min(
      60,
      Math.max(4, Math.round(Number(input.rateLimitPerMinute) || DEFAULT_AI_CONCIERGE_SETTINGS.rateLimitPerMinute))
    ),
    rateLimitPerHour: Math.min(
      500,
      Math.max(20, Math.round(Number(input.rateLimitPerHour) || DEFAULT_AI_CONCIERGE_SETTINGS.rateLimitPerHour))
    ),
    maxConversationMessages: Math.min(
      80,
      Math.max(10, Math.round(Number(input.maxConversationMessages) || DEFAULT_AI_CONCIERGE_SETTINGS.maxConversationMessages))
    )
  };
}
async function getAiSettings(exec = getDb()) {
  const row = await exec.prepare(`SELECT value_json FROM hotel_settings WHERE key = 'ai_config'`).get();
  if (!row) return DEFAULT_AI_CONCIERGE_SETTINGS;
  try {
    return normalizeAiSettings(JSON.parse(row.value_json));
  } catch {
    return DEFAULT_AI_CONCIERGE_SETTINGS;
  }
}
async function saveAiSettings(patch, exec = getDb()) {
  const current = await getAiSettings(exec);
  const merged = normalizeAiSettings({
    ...current,
    ...patch,
    greetings: {
      fr: { ...current.greetings.fr, ...patch.greetings?.fr || {} },
      en: { ...current.greetings.en, ...patch.greetings?.en || {} },
      ar: { ...current.greetings.ar, ...patch.greetings?.ar || {} }
    },
    suggestedQuestions: {
      fr: patch.suggestedQuestions?.fr ?? current.suggestedQuestions.fr,
      en: patch.suggestedQuestions?.en ?? current.suggestedQuestions.en,
      ar: patch.suggestedQuestions?.ar ?? current.suggestedQuestions.ar
    }
  });
  await exec.prepare(
    `INSERT INTO hotel_settings (key, value_json, updated_at)
       VALUES ('ai_config', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
  ).run(JSON.stringify(merged));
  return merged;
}
function getAiEngineHealth() {
  const clean = (v) => String(v || "").trim().replace(/^["']|["']$/g, "").trim();
  const deepseekKey = clean(process.env.DEEPSEEK_API_KEY);
  const geminiKey = clean(process.env.GEMINI_API_KEY) || clean(process.env.GOOGLE_API_KEY);
  return {
    deepseekConfigured: deepseekKey.length > 8 && !deepseekKey.includes("REPLACE_WITH"),
    deepseekModel: clean(process.env.DEEPSEEK_MODEL) || "deepseek-chat",
    geminiLiveConfigured: geminiKey.length > 8 && !geminiKey.includes("REPLACE_WITH"),
    geminiLiveModel: clean(process.env.GEMINI_LIVE_MODEL) || "gemini-2.5-flash-native-audio-preview-12-2025",
    geminiLiveApiVersion: clean(process.env.GEMINI_LIVE_API_VERSION) || "v1alpha"
  };
}
function buildPublicAiConfig(settings) {
  const health = getAiEngineHealth();
  return {
    enabled: settings.enabled,
    voiceEnabled: settings.voiceEnabled,
    supportedLanguages: settings.supportedLanguages,
    voiceLanguages: settings.voiceLanguages,
    voiceProvider: settings.voiceProvider,
    speechRate: settings.speechRate,
    greetings: settings.greetings,
    suggestedQuestions: settings.suggestedQuestions,
    handoverEnabled: settings.handoverEnabled,
    maxConversationMessages: settings.maxConversationMessages,
    liveAssistantReady: true,
    realtimeVoiceReady: health.geminiLiveConfigured
  };
}
function maskTranscriptPii(text) {
  if (!text) return "";
  let out = String(text);
  out = out.replace(
    /\b([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)(@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
    (_m, first, _rest, domain) => `${first}***${domain}`
  );
  out = out.replace(/\b(?:\d[ -]?){13,19}\b/g, "[REDACTED-NUMBER]");
  out = out.replace(/(?<!CS-\d{0,6})(?<!\d{4}-\d{2}-)(\+?\d[\d\s().-]{7,16}\d)/g, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length < 8) return match;
    if (/^\d{4}-\d{2}-\d{2}$/.test(match.trim())) return match;
    return `${digits.slice(0, 3)}\u2022\u2022\u2022\u2022${digits.slice(-2)}`;
  });
  return out;
}
function generateAiConversationId() {
  return `cs_ai_${crypto2.randomBytes(8).toString("hex")}`;
}
function inferConversationCategory(toolsUsed, message) {
  if (toolsUsed.includes("check_availability_and_quote") || toolsUsed.includes("create_booking_request")) {
    return "R\xE9servations & Tarifs";
  }
  if (toolsUsed.includes("get_booking_status")) return "Suivi de R\xE9servation";
  if (toolsUsed.includes("request_human_assistance")) return "Transfert R\xE9ception";
  if (toolsUsed.includes("search_accommodations")) return "Chambres & H\xE9bergement";
  if (toolsUsed.includes("get_dining_and_events")) return "Table & \xC9v\xE9nements";
  if (toolsUsed.includes("get_location_and_heritage")) return "Histoire & Cherchell";
  const lower = message.toLowerCase();
  if (/reserv|book|tarif|prix|disponib|availab|حجز|سعر/.test(lower)) return "R\xE9servations & Tarifs";
  if (/chambre|suite|room|lit|غرفة|جناح/.test(lower)) return "Chambres & H\xE9bergement";
  if (/restaur|café|thé|menu|diner|dining|مطعم|مقهى/.test(lower)) return "Table & Salon de Th\xE9";
  if (/événement|event|conférence|réunion|séminaire|مؤتمر|فعالية/.test(lower)) return "\xC9v\xE9nements";
  if (/histoire|cherchell|musée|phare|heritage|تاريخ|شرشال/.test(lower)) return "Histoire & Cherchell";
  return "G\xE9n\xE9ral";
}
async function recordAiInteraction(input) {
  const db = getDb();
  const convId = String(input.conversationId || generateAiConversationId()).slice(0, 64);
  const maskedUser = maskTranscriptPii(input.userMessage).slice(0, 2e3);
  const maskedAssistant = maskTranscriptPii(input.assistantMessage).slice(0, 4e3);
  const tools = Array.isArray(input.toolsUsed) ? input.toolsUsed : [];
  const category = inferConversationCategory(tools, input.userMessage);
  const responseMs = Math.max(0, Math.round(Number(input.responseMs || 0)));
  const hadErrorInt = input.hadError ? 1 : 0;
  const existing = await db.prepare(
    `SELECT id, mode, message_count, avg_response_ms FROM ai_conversations WHERE id = ? LIMIT 1`
  ).get(convId);
  if (!existing) {
    await db.prepare(
      `INSERT INTO ai_conversations (
          id, mode, language, status, category, provider_mode,
          booking_initiated, booking_reference, handover_requested, handover_ticket_id,
          message_count, error_count, avg_response_ms, last_user_preview
        ) VALUES (?, ?, ?, 'Active', ?, ?, ?, ?, ?, ?, 2, ?, ?, ?)`
    ).run(
      convId,
      input.modality,
      input.language,
      category,
      input.providerMode,
      input.bookingReference ? 1 : 0,
      input.bookingReference || "",
      input.handoverTicketId ? 1 : 0,
      input.handoverTicketId || "",
      hadErrorInt,
      responseMs,
      maskedUser.slice(0, 140)
    );
  } else {
    const nextMode = existing.mode === input.modality ? existing.mode : "hybrid";
    const prevCount = Number(existing.message_count || 0);
    const prevAvg = Number(existing.avg_response_ms || 0);
    const turns = Math.max(1, Math.floor(prevCount / 2));
    const nextAvg = responseMs > 0 ? Math.round((prevAvg * turns + responseMs) / (turns + 1)) : prevAvg;
    await db.prepare(
      `UPDATE ai_conversations
         SET mode = ?,
             language = ?,
             category = CASE WHEN ? != 'G\xE9n\xE9ral' THEN ? ELSE category END,
             provider_mode = ?,
             booking_initiated = CASE WHEN ? != '' THEN 1 ELSE booking_initiated END,
             booking_reference = CASE WHEN ? != '' THEN ? ELSE booking_reference END,
             handover_requested = CASE WHEN ? != '' THEN 1 ELSE handover_requested END,
             handover_ticket_id = CASE WHEN ? != '' THEN ? ELSE handover_ticket_id END,
             message_count = message_count + 2,
             error_count = error_count + ?,
             avg_response_ms = ?,
             last_user_preview = ?,
             updated_at = datetime('now')
         WHERE id = ?`
    ).run(
      nextMode,
      input.language,
      category,
      category,
      input.providerMode,
      input.bookingReference || "",
      input.bookingReference || "",
      input.bookingReference || "",
      input.handoverTicketId || "",
      input.handoverTicketId || "",
      input.handoverTicketId || "",
      hadErrorInt,
      nextAvg,
      maskedUser.slice(0, 140),
      convId
    );
  }
  if (maskedUser) {
    await db.prepare(
      `INSERT INTO ai_messages (conversation_id, role, modality, content, tools_json, response_ms, had_error)
         VALUES (?, 'user', ?, ?, '[]', 0, 0)`
    ).run(convId, input.modality, maskedUser);
  }
  if (maskedAssistant) {
    await db.prepare(
      `INSERT INTO ai_messages (conversation_id, role, modality, content, tools_json, response_ms, had_error)
         VALUES (?, 'assistant', ?, ?, ?, ?, ?)`
    ).run(
      convId,
      input.modality,
      maskedAssistant,
      JSON.stringify(tools),
      responseMs,
      hadErrorInt
    );
  }
}
async function linkAiHandoverSubmission(conversationId, ticketId) {
  if (!conversationId || !ticketId) return;
  const db = getDb();
  await db.prepare(
    `UPDATE ai_conversations
       SET handover_requested = 1, handover_ticket_id = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(ticketId, conversationId);
}

// src/data/hotelData.ts
var HOTEL_PHOTOS = [
  {
    id: "facade-night",
    src: "/images/facade-night.jpg",
    figureNumber: "01",
    category: "architecture",
    aspect: "landscape",
    alt: {
      fr: "Fa\xE7ade historique illumin\xE9e de l\u2019H\xF4tel C\xE9sar\xE9e la nuit \xE0 Cherchell",
      en: "Illuminated historic facade of H\xF4tel C\xE9sar\xE9e at night in Cherchell",
      ar: "\u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0627\u0644\u0645\u0636\u064A\u0626\u0629 \u0644\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0644\u064A\u0644\u0627\u064B \u0641\u064A \u0634\u0631\u0634\u0627\u0644"
    },
    caption: {
      fr: "Fa\xE7ade architecturale patrimoniale \u2014 arches en pierre, ferronnerie et entr\xE9e principale",
      en: "Heritage architectural facade \u2014 stone arches, wrought ironwork, and main entrance",
      ar: "\u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0627\u0644\u062A\u0631\u0627\u062B\u064A\u0629 \u2014 \u0623\u0642\u0648\u0627\u0633 \u062D\u062C\u0631\u064A\u0629 \u0648\u0623\u0639\u0645\u0627\u0644 \u062D\u062F\u064A\u062F \u0645\u0637\u0631\u0648\u0642 \u0648\u0627\u0644\u0645\u062F\u062E\u0644 \u0627\u0644\u0631\u0626\u064A\u0633\u064A"
    },
    locationNote: {
      fr: "Rue Abdelhak Noufi, Cherchell",
      en: "Rue Abdelhak Noufi, Cherchell",
      ar: "\u0634\u0627\u0631\u0639 \u0639\u0628\u062F \u0627\u0644\u062D\u0642 \u0646\u0648\u0641\u064A\u060C \u0634\u0631\u0634\u0627\u0644"
    }
  },
  {
    id: "balcony-lighthouse-view",
    src: "/images/balcony-lighthouse-view.jpg",
    figureNumber: "02",
    category: "views",
    aspect: "landscape",
    alt: {
      fr: "Vue depuis un balcon en fer forg\xE9 de l\u2019H\xF4tel C\xE9sar\xE9e sur les arbres de la place, le phare de Cherchell et la M\xE9diterran\xE9e",
      en: "View from a wrought-iron balcony at H\xF4tel C\xE9sar\xE9e overlooking the trees, Cherchell lighthouse, and the Mediterranean Sea",
      ar: "\u0625\u0637\u0644\u0627\u0644\u0629 \u0645\u0646 \u0634\u0631\u0641\u0629 \u0627\u0644\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0637\u0631\u0648\u0642 \u0628\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0639\u0644\u0649 \u0623\u0634\u062C\u0627\u0631 \u0627\u0644\u0633\u0627\u062D\u0629 \u0648\u0645\u0646\u0627\u0631\u0629 \u0634\u0631\u0634\u0627\u0644 \u0648\u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637"
    },
    caption: {
      fr: "Perspective depuis les balcons \u2014 canop\xE9e de la place, phare de Cherchell et horizon m\xE9diterran\xE9en",
      en: "Balcony perspective \u2014 square canopy, Cherchell lighthouse, and Mediterranean horizon",
      ar: "\u0645\u0634\u0647\u062F \u0645\u0646 \u0627\u0644\u0634\u0631\u0641\u0627\u062A \u2014 \u062E\u0636\u0631\u0629 \u0627\u0644\u0633\u0627\u062D\u0629 \u0648\u0645\u0646\u0627\u0631\u0629 \u0634\u0631\u0634\u0627\u0644 \u0648\u0623\u0641\u0642 \u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637"
    },
    locationNote: {
      fr: "Fa\xE7ade orient\xE9e M\xE9diterran\xE9e",
      en: "Mediterranean-facing facade",
      ar: "\u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0645\u0637\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637"
    }
  },
  {
    id: "balcony-crimson-awning",
    src: "/images/balcony-crimson-awning.jpg",
    figureNumber: "03",
    category: "views",
    aspect: "landscape",
    alt: {
      fr: "Porte-fen\xEAtre ouverte sur le balcon avec auvent bordeaux, garde-corps en fer forg\xE9 et vue mer \xE0 Cherchell",
      en: "Open French doors onto the balcony with crimson awning, wrought-iron railing, and Cherchell sea view",
      ar: "\u0634\u0631\u0641\u0629 \u0645\u0641\u062A\u0648\u062D\u0629 \u0628\u0645\u0638\u0644\u0629 \u0642\u0631\u0645\u0632\u064A\u0629 \u0648\u0633\u064A\u0627\u062C \u062D\u062F\u064A\u062F\u064A \u0645\u0637\u0631\u0648\u0642 \u0648\u0625\u0637\u0644\u0627\u0644\u0629 \u0628\u062D\u0631\u064A\u0629 \u0641\u064A \u0634\u0631\u0634\u0627\u0644"
    },
    caption: {
      fr: "Ouverture sur la lumi\xE8re de Cherchell \u2014 auvents bordeaux et ferronnerie d\u2019\xE9poque",
      en: "Opening onto Cherchell light \u2014 crimson awnings and period ironwork",
      ar: "\u0627\u0646\u0641\u062A\u0627\u062D \u0639\u0644\u0649 \u0636\u0648\u0621 \u0634\u0631\u0634\u0627\u0644 \u2014 \u0627\u0644\u0645\u0638\u0644\u0627\u062A \u0627\u0644\u0642\u0631\u0645\u0632\u064A\u0629 \u0648\u0627\u0644\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0637\u0631\u0648\u0642 \u0627\u0644\u0623\u0635\u064A\u0644"
    },
    locationNote: {
      fr: "\xC9tages sup\xE9rieurs",
      en: "Upper floors",
      ar: "\u0627\u0644\u0637\u0648\u0627\u0628\u0642 \u0627\u0644\u0639\u0644\u0648\u064A\u0629"
    }
  },
  {
    id: "room-double-classic",
    src: "/images/room-double-classic.jpg",
    figureNumber: "04",
    category: "rooms",
    aspect: "landscape",
    alt: {
      fr: "Chambre Double de l\u2019H\xF4tel C\xE9sar\xE9e avec t\xEAte de lit sculpt\xE9e beige, liser\xE9 laiton et appliques murales",
      en: "Double Room at H\xF4tel C\xE9sar\xE9e with sculpted camel headboard, brass inlay, and warm reading sconces",
      ar: "\u063A\u0631\u0641\u0629 \u0645\u0632\u062F\u0648\u062C\u0629 \u0641\u064A \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0628\u0631\u0623\u0633 \u0633\u0631\u064A\u0631 \u0645\u0646\u062D\u0648\u062A \u0648\u062A\u0641\u0627\u0635\u064A\u0644 \u0646\u062D\u0627\u0633\u064A\u0629 \u0648\u0625\u0636\u0627\u0621\u0629 \u062F\u0627\u0641\u0626\u0629"
    },
    caption: {
      fr: "Chambre Double \u2014 t\xEAte de lit g\xE9om\xE9trique en velours sable, d\xE9tails laiton et literie immacul\xE9e",
      en: "Double Room \u2014 geometric sand-velvet headboard, brass detailing, and crisp white linens",
      ar: "\u063A\u0631\u0641\u0629 \u0645\u0632\u062F\u0648\u062C\u0629 \u2014 \u062A\u0635\u0645\u064A\u0645 \u062F\u0627\u0641\u0626 \u0628\u0644\u0648\u0646 \u0627\u0644\u0631\u0645\u0644 \u0648\u062A\u0641\u0627\u0635\u064A\u0644 \u0646\u062D\u0627\u0633\u064A\u0629 \u0648\u0628\u064A\u0627\u0636\u0627\u062A \u0641\u0627\u062E\u0631\u0629"
    },
    locationNote: {
      fr: "H\xE9bergement r\xE9nov\xE9",
      en: "Renovated accommodation",
      ar: "\u063A\u0631\u0641 \u0645\u062C\u062F\u062F\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644"
    }
  },
  {
    id: "room-twin-heritage",
    src: "/images/room-twin-heritage.jpg",
    figureNumber: "05",
    category: "rooms",
    aspect: "landscape",
    alt: {
      fr: "Chambre Twin de l\u2019H\xF4tel C\xE9sar\xE9e avec bureau en ch\xEAne clair, coffre-fort, mini-r\xE9frig\xE9rateur, lampe en laiton et fauteuil terre cuite",
      en: "Twin Room at H\xF4tel C\xE9sar\xE9e with pale oak desk, in-room safe, mini-fridge, brass dome lamp, and terracotta armchair",
      ar: "\u063A\u0631\u0641\u0629 \u0628\u0633\u0631\u064A\u0631\u064A\u0646 \u0645\u0646\u0641\u0635\u0644\u064A\u0646 \u0641\u064A \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0645\u0639 \u0645\u0643\u062A\u0628 \u062E\u0634\u0628\u064A \u0648\u062E\u0632\u0646\u0629 \u0648\u062B\u0644\u0627\u062C\u0629 \u0635\u063A\u064A\u0631\u0629 \u0648\u0645\u0635\u0628\u0627\u062D \u0646\u062D\u0627\u0633\u064A"
    },
    caption: {
      fr: "Chambre Twin \u2014 mobilier en ch\xEAne clair, lampe coupole en laiton, coffre-fort et coin lecture",
      en: "Twin Room \u2014 pale oak cabinetry, brass dome lamp, in-room safe, and reading corner",
      ar: "\u063A\u0631\u0641\u0629 \u062A\u0648\u0623\u0645 \u2014 \u0623\u062B\u0627\u062B \u062E\u0634\u0628\u064A \u0641\u0627\u062A\u062D \u0648\u0645\u0635\u0628\u0627\u062D \u0646\u062D\u0627\u0633\u064A \u0648\u062E\u0632\u0646\u0629 \u0648\u0631\u0643\u0646 \u062C\u0644\u0648\u0633 \u0645\u0631\u064A\u062D"
    },
    locationNote: {
      fr: "Confort contemporain",
      en: "Contemporary comfort",
      ar: "\u0631\u0627\u062D\u0629 \u0645\u0639\u0627\u0635\u0631\u0629"
    }
  },
  {
    id: "room-twin-wide",
    src: "/images/room-twin-wide.jpg",
    figureNumber: "06",
    category: "rooms",
    aspect: "landscape",
    alt: {
      fr: "Vue panoramique de la Chambre Twin avec grand miroir en pied, porte-bagages, bureau et voilages lumineux",
      en: "Wide view of the Twin Room featuring full-length oak mirror, luggage bench, writing desk, and floor-to-ceiling sheer drapes",
      ar: "\u0645\u0646\u0638\u0631 \u0648\u0627\u0633\u0639 \u0644\u063A\u0631\u0641\u0629 \u0627\u0644\u0633\u0631\u064A\u0631\u064A\u0646 \u0627\u0644\u0645\u0646\u0641\u0635\u0644\u064A\u0646 \u0645\u0639 \u0645\u0631\u0622\u0629 \u0643\u0627\u0645\u0644\u0629 \u0648\u0645\u0643\u062A\u0628 \u0648\u0633\u062A\u0627\u0626\u0631 \u0634\u0641\u0627\u0641\u0629"
    },
    caption: {
      fr: "Volume lumineux \u2014 grand miroir en ch\xEAne, espace bureau et rideaux toute hauteur",
      en: "Luminous proportions \u2014 full-length oak mirror, writing desk, and full-height drapery",
      ar: "\u0645\u0633\u0627\u062D\u0629 \u0645\u0634\u0631\u0642\u0629 \u2014 \u0645\u0631\u0622\u0629 \u0637\u0648\u064A\u0644\u0629 \u0648\u0645\u0643\u062A\u0628 \u0639\u0645\u0644 \u0648\u0633\u062A\u0627\u0626\u0631 \u0645\u0645\u062A\u062F\u0629 \u0628\u0637\u0648\u0644 \u0627\u0644\u063A\u0631\u0641\u0629"
    },
    locationNote: {
      fr: "Chambre Twin",
      en: "Twin Room",
      ar: "\u063A\u0631\u0641\u0629 \u062A\u0648\u0623\u0645"
    }
  },
  {
    id: "room-family-triple",
    src: "/images/room-family-triple.jpg",
    figureNumber: "07",
    category: "rooms",
    aspect: "landscape",
    alt: {
      fr: "Chambre Familiale Triple de l\u2019H\xF4tel C\xE9sar\xE9e r\xE9unissant un lit double et un lit individuel avec coin salon",
      en: "Family Triple Room at H\xF4tel C\xE9sar\xE9e combining a double bed and a single bed with lounge seating",
      ar: "\u063A\u0631\u0641\u0629 \u0639\u0627\u0626\u0644\u064A\u0629 \u062B\u0644\u0627\u062B\u064A\u0629 \u0641\u064A \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u062A\u0636\u0645 \u0633\u0631\u064A\u0631\u0627\u064B \u0645\u0632\u062F\u0648\u062C\u0627\u064B \u0648\u0633\u0631\u064A\u0631\u0627\u064B \u0641\u0631\u062F\u064A\u0627\u064B \u0645\u0639 \u0631\u0643\u0646 \u062C\u0644\u0648\u0633"
    },
    caption: {
      fr: "Chambre Triple / Familiale \u2014 un grand lit double, un lit individuel et salon d\u2019appoint",
      en: "Triple / Family Room \u2014 one double bed, one single bed, and lounge corner",
      ar: "\u063A\u0631\u0641\u0629 \u0639\u0627\u0626\u0644\u064A\u0629 \u062B\u0644\u0627\u062B\u064A\u0629 \u2014 \u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C \u0648\u0633\u0631\u064A\u0631 \u0641\u0631\u062F\u064A \u0648\u0631\u0643\u0646 \u0627\u0633\u062A\u0631\u0627\u062D\u0629"
    },
    locationNote: {
      fr: "S\xE9jours en famille",
      en: "Family stays",
      ar: "\u0625\u0642\u0627\u0645\u0627\u062A \u0639\u0627\u0626\u0644\u064A\u0629"
    }
  },
  {
    id: "room-triple-spacious",
    src: "/images/room-triple-spacious.jpg",
    figureNumber: "08",
    category: "rooms",
    aspect: "landscape",
    alt: {
      fr: "Spacieuse chambre triple avec \xE9clairage indirect en corniche, mur textur\xE9 bronze et espace bureau",
      en: "Spacious triple accommodation with warm cove lighting, textured bronze accent wall, and oak writing desk",
      ar: "\u063A\u0631\u0641\u0629 \u062B\u0644\u0627\u062B\u064A\u0629 \u0641\u0633\u064A\u062D\u0629 \u0628\u0625\u0636\u0627\u0621\u0629 \u0645\u062E\u0641\u064A\u0629 \u062F\u0627\u0641\u0626\u0629 \u0648\u062C\u062F\u0627\u0631 \u0628\u0631\u0648\u0646\u0632\u064A \u0648\u0645\u0643\u062A\u0628 \u062E\u0634\u0628\u064A"
    },
    caption: {
      fr: "Chambre Triple Sup\xE9rieure \u2014 murs textur\xE9s bronze, \xE9clairage architectural indirect et volumes g\xE9n\xE9reux",
      en: "Superior Triple Room \u2014 textured bronze accent wall, architectural cove lighting, and generous space",
      ar: "\u063A\u0631\u0641\u0629 \u062B\u0644\u0627\u062B\u064A\u0629 \u0641\u0633\u064A\u062D\u0629 \u2014 \u062C\u062F\u0631\u0627\u0646 \u0628\u0631\u0648\u0646\u0632\u064A\u0629 \u0648\u0625\u0636\u0627\u0621\u0629 \u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u062F\u0627\u0641\u0626\u0629 \u0648\u0645\u0633\u0627\u062D\u0627\u062A \u0631\u062D\u0628\u0629"
    },
    locationNote: {
      fr: "H\xE9bergement familial",
      en: "Family wing",
      ar: "\u0627\u0644\u062C\u0646\u0627\u062D \u0627\u0644\u0639\u0627\u0626\u0644\u064A"
    }
  },
  {
    id: "restaurant-hall",
    src: "/images/restaurant-hall.jpg",
    figureNumber: "09",
    category: "dining",
    aspect: "portrait",
    alt: {
      fr: "Salle du restaurant de l\u2019H\xF4tel C\xE9sar\xE9e \u2014 sol en marbre blanc, fauteuils en velours ocre, boiseries et tableaux encadr\xE9s",
      en: "Restaurant dining hall at H\xF4tel C\xE9sar\xE9e \u2014 white veined marble floor, ochre velvet seating, wall molding, and framed artworks",
      ar: "\u0642\u0627\u0639\u0629 \u0645\u0637\u0639\u0645 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u2014 \u0623\u0631\u0636\u064A\u0629 \u0631\u062E\u0627\u0645\u064A\u0629 \u0628\u064A\u0636\u0627\u0621 \u0648\u0643\u0631\u0627\u0633\u064A \u0645\u062E\u0645\u0644\u064A\u0629 \u0630\u0647\u0628\u064A\u0629 \u0648\u0644\u0648\u062D\u0627\u062A \u0641\u0646\u064A\u0629 \u0645\u0624\u0637\u0631\u0629"
    },
    caption: {
      fr: "Le Restaurant C\xE9sar\xE9e \u2014 salle lumineuse en marbre blanc, assises ocre dor\xE9 et tableaux d\xE9di\xE9s \xE0 Cherchell",
      en: "Le Restaurant C\xE9sar\xE9e \u2014 bright white-marble dining room, ochre velvet chairs, and framed Cherchell views",
      ar: "\u0645\u0637\u0639\u0645 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u2014 \u0642\u0627\u0639\u0629 \u0631\u062E\u0627\u0645\u064A\u0629 \u0645\u0634\u0631\u0642\u0629 \u0648\u0645\u0642\u0627\u0639\u062F \u0645\u062E\u0645\u0644\u064A\u0629 \u0628\u0644\u0648\u0646 \u0627\u0644\u0645\u063A\u0631\u0629 \u0648\u0644\u0648\u062D\u0627\u062A \u0644\u0645\u062F\u064A\u0646\u0629 \u0634\u0631\u0634\u0627\u0644"
    },
    locationNote: {
      fr: "Restauration sur place",
      en: "On-site dining room",
      ar: "\u0642\u0627\u0639\u0629 \u0627\u0644\u0645\u0637\u0639\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A\u0629"
    }
  }
];
var INITIAL_ROOM_CATEGORIES = [
  {
    slug: "chambre-balcon-vue-mer",
    editorialIndex: "01",
    category: "balcony",
    name: {
      fr: "Chambre Balcon Vue Phare & M\xE9diterran\xE9e",
      en: "Balcony Room \u2014 Lighthouse & Sea View",
      ar: "\u063A\u0631\u0641\u0629 \u0628\u0634\u0631\u0641\u0629 \u0645\u0637\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0627\u0631\u0629 \u0648\u0627\u0644\u0628\u062D\u0631"
    },
    subtitle: {
      fr: "Balcon en fer forg\xE9 \xB7 Auvent bordeaux \xB7 Perspective maritime",
      en: "Wrought-iron balcony \xB7 Crimson awning \xB7 Maritime perspective",
      ar: "\u0634\u0631\u0641\u0629 \u062D\u062F\u064A\u062F \u0645\u0637\u0631\u0648\u0642 \xB7 \u0645\u0638\u0644\u0629 \u0642\u0631\u0645\u0632\u064A\u0629 \xB7 \u0625\u0637\u0644\u0627\u0644\u0629 \u0628\u062D\u0631\u064A\u0629"
    },
    summary: {
      fr: "Ouverte par de hautes portes-fen\xEAtres sur un balcon en fer forg\xE9, cette chambre associe le charme de la fa\xE7ade historique \xE0 une perspective d\xE9gag\xE9e sur la place arbor\xE9e, le phare de Cherchell et la M\xE9diterran\xE9e.",
      en: "Opening through tall French doors onto a wrought-iron balcony, this room pairs the historic facade with an unobstructed outlook over the tree-lined square, Cherchell lighthouse, and the Mediterranean.",
      ar: "\u062A\u0641\u062A\u062D \u0639\u0628\u0631 \u0623\u0628\u0648\u0627\u0628 \u0634\u0631\u0641\u0629 \u0639\u0627\u0644\u064A\u0629 \u0639\u0644\u0649 \u0633\u064A\u0627\u062C \u062D\u062F\u064A\u062F\u064A \u0645\u0637\u0631\u0648\u0642\u060C \u0644\u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0623\u0635\u0627\u0644\u0629 \u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0648\u0625\u0637\u0644\u0627\u0644\u0629 \u0645\u0641\u062A\u0648\u062D\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u0627\u062D\u0629 \u0627\u0644\u062E\u0636\u0631\u0627\u0621 \u0648\u0645\u0646\u0627\u0631\u0629 \u0634\u0631\u0634\u0627\u0644 \u0648\u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637."
    },
    description: {
      fr: "Enti\xE8rement r\xE9habilit\xE9e lors de la renaissance de l\u2019H\xF4tel C\xE9sar\xE9e en 2024, cette cat\xE9gorie met en valeur les ouvertures historiques de l\u2019\xE9difice. \xC0 l\u2019int\xE9rieur, des tons pierre et sable, une t\xEAte de lit sculpt\xE9e soulign\xE9e de laiton, un bureau en ch\xEAne clair et un \xE9clairage chaleureux cr\xE9ent une atmosph\xE8re sereine au-dessus du c\u0153ur historique de Cherchell.",
      en: "Fully renewed during H\xF4tel C\xE9sar\xE9e\u2019s 2024 restoration, this category celebrates the building\u2019s historic balconies. Inside, warm sandstone tones, a sculpted brass-accented headboard, pale oak desk, and calm lighting frame a restful stay above historic Cherchell.",
      ar: "\u0623\u064F\u0639\u064A\u062F \u062A\u0623\u0647\u064A\u0644 \u0647\u0630\u0647 \u0627\u0644\u0641\u0626\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u062E\u0644\u0627\u0644 \u062A\u062C\u062F\u064A\u062F \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0639\u0627\u0645 2024\u060C \u0645\u0639 \u0627\u0644\u062D\u0641\u0627\u0638 \u0639\u0644\u0649 \u0627\u0644\u0634\u0631\u0641\u0627\u062A \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0644\u0644\u0645\u0628\u0646\u0649. \u0641\u064A \u0627\u0644\u062F\u0627\u062E\u0644\u060C \u062A\u062A\u0646\u0627\u063A\u0645 \u0623\u0644\u0648\u0627\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u062F\u0627\u0641\u0626 \u0648\u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0646\u062D\u0627\u0633 \u0648\u0627\u0644\u0623\u062B\u0627\u062B \u0627\u0644\u062E\u0634\u0628\u064A \u0627\u0644\u0641\u0627\u062A\u062D \u0644\u062A\u0645\u0646\u062D \u0625\u0642\u0627\u0645\u0629 \u0647\u0627\u062F\u0626\u0629 \u0641\u064A \u0642\u0644\u0628 \u0634\u0631\u0634\u0627\u0644."
    },
    viewType: {
      fr: "Place arbor\xE9e, phare de Cherchell & mer",
      en: "Tree-lined square, Cherchell lighthouse & sea",
      ar: "\u0627\u0644\u0633\u0627\u062D\u0629 \u0627\u0644\u062E\u0636\u0631\u0627\u0621 \u0648\u0645\u0646\u0627\u0631\u0629 \u0634\u0631\u0634\u0627\u0644 \u0648\u0627\u0644\u0628\u062D\u0631"
    },
    basePrice: 13500,
    weekendPrice: 15e3,
    minStay: 1,
    maxStay: 30,
    maxGuests: 2,
    beds: {
      fr: "1 grand lit double",
      en: "1 Double / Queen bed",
      ar: "\u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C \u0643\u0628\u064A\u0631"
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: "balcony-lighthouse-view",
    imageUrl: "/images/balcony-lighthouse-view.jpg",
    galleryUrls: [
      "/images/balcony-lighthouse-view.jpg",
      "/images/balcony-crimson-awning.jpg",
      "/images/room-double-classic.jpg"
    ],
    highlights: [
      {
        fr: "Balcon privatif en fer forg\xE9 avec auvent bordeaux",
        en: "Private wrought-iron balcony with scalloped crimson awning",
        ar: "\u0634\u0631\u0641\u0629 \u062E\u0627\u0635\u0629 \u0645\u0646 \u0627\u0644\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0637\u0631\u0648\u0642 \u0645\u0639 \u0645\u0638\u0644\u0629 \u0642\u0631\u0645\u0632\u064A\u0629"
      },
      {
        fr: "Vue d\xE9gag\xE9e sur le phare de Cherchell et la M\xE9diterran\xE9e",
        en: "Open view toward Cherchell lighthouse and the Mediterranean",
        ar: "\u0625\u0637\u0644\u0627\u0644\u0629 \u0645\u0641\u062A\u0648\u062D\u0629 \u0646\u062D\u0648 \u0645\u0646\u0627\u0631\u0629 \u0634\u0631\u0634\u0627\u0644 \u0648\u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637"
      },
      {
        fr: "R\xE9novation int\xE9grale achev\xE9e en septembre 2024",
        en: "Complete interior renewal completed in September 2024",
        ar: "\u062A\u062C\u062F\u064A\u062F \u062F\u0627\u062E\u0644\u064A \u0643\u0627\u0645\u0644 \u0623\u064F\u0646\u062C\u0632 \u0641\u064A \u0633\u0628\u062A\u0645\u0628\u0631 2024"
      }
    ],
    amenities: [
      { fr: "Climatisation individuelle", en: "Individual climate control", ar: "\u062A\u0643\u064A\u064A\u0641 \u0647\u0648\u0627\u0621 \u0645\u0633\u062A\u0642\u0644" },
      { fr: "T\xE9l\xE9viseur \xE9cran plat", en: "Flat-screen television", ar: "\u062A\u0644\u0641\u0627\u0632 \u0628\u0634\u0627\u0634\u0629 \u0645\u0633\u0637\u062D\u0629" },
      { fr: "Wi-Fi haut d\xE9bit", en: "High-speed Wi-Fi", ar: "\u0648\u0627\u064A \u0641\u0627\u064A \u0639\u0627\u0644\u064A \u0627\u0644\u0633\u0631\u0639\u0629" },
      { fr: "Coffre-fort individuel", en: "In-room safe", ar: "\u062E\u0632\u0646\u0629 \u0634\u062E\u0635\u064A\u0629" },
      { fr: "Mini-r\xE9frig\xE9rateur", en: "Mini-fridge", ar: "\u062B\u0644\u0627\u062C\u0629 \u0635\u063A\u064A\u0631\u0629" },
      { fr: "Bureau en ch\xEAne clair", en: "Pale oak writing desk", ar: "\u0645\u0643\u062A\u0628 \u0639\u0645\u0644 \u062E\u0634\u0628\u064A" }
    ],
    operationalRooms: 6,
    availableNow: 6
  },
  {
    slug: "chambre-double-classique",
    editorialIndex: "02",
    category: "double",
    name: {
      fr: "Chambre Double Classique",
      en: "Classic Double Room",
      ar: "\u063A\u0631\u0641\u0629 \u0645\u0632\u062F\u0648\u062C\u0629 \u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629"
    },
    subtitle: {
      fr: "Confort contemporain \xB7 Finitions sable & laiton \xB7 Lit double",
      en: "Contemporary comfort \xB7 Sand & brass finishes \xB7 Double bed",
      ar: "\u0631\u0627\u062D\u0629 \u0645\u0639\u0627\u0635\u0631\u0629 \xB7 \u062A\u0634\u0637\u064A\u0628\u0627\u062A \u0631\u0645\u0644\u064A\u0629 \u0648\u0646\u062D\u0627\u0633\u064A\u0629 \xB7 \u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C"
    },
    summary: {
      fr: "Pens\xE9e pour les s\xE9jours culturels ou professionnels \xE0 Cherchell, la Chambre Double Classique offre une literie soign\xE9e, des murs aux teintes min\xE9rales et un mobilier contemporain en bois clair.",
      en: "Designed for cultural or business stays in Cherchell, the Classic Double Room pairs crisp bedding with mineral-toned walls and contemporary light-oak furnishings.",
      ar: "\u0635\u064F\u0645\u0645\u062A \u0644\u0644\u0625\u0642\u0627\u0645\u0627\u062A \u0627\u0644\u062B\u0642\u0627\u0641\u064A\u0629 \u0648\u0627\u0644\u0645\u0647\u0646\u064A\u0629 \u0641\u064A \u0634\u0631\u0634\u0627\u0644\u060C \u0648\u062A\u062C\u0645\u0639 \u0627\u0644\u063A\u0631\u0641\u0629 \u0627\u0644\u0645\u0632\u062F\u0648\u062C\u0629 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u0628\u064A\u0646 \u0627\u0644\u0623\u0633\u0631\u0651\u0629 \u0627\u0644\u0645\u0631\u064A\u062D\u0629 \u0648\u0627\u0644\u062C\u062F\u0631\u0627\u0646 \u0627\u0644\u0647\u0627\u062F\u0626\u0629 \u0648\u0627\u0644\u0623\u062B\u0627\u062B \u0627\u0644\u062E\u0634\u0628\u064A \u0627\u0644\u0645\u0639\u0627\u0635\u0631."
    },
    description: {
      fr: "Chaque d\xE9tail a \xE9t\xE9 s\xE9lectionn\xE9 lors de la r\xE9novation 2024 pour conjuguer calme et fonctionnalit\xE9 : t\xEAte de lit tapiss\xE9e avec inserts en laiton, liseuses orientables, voilages filtrant la lumi\xE8re m\xE9diterran\xE9enne, penderie compl\xE8te avec coffre-fort et mini-r\xE9frig\xE9rateur.",
      en: "Every detail was selected during the 2024 renovation to unite calm with practicality: upholstered headboard with brass inlay, warm reading lamps, light-filtering drapery, full wardrobe with safe, and mini-fridge.",
      ar: "\u0627\u062E\u062A\u064A\u0631\u062A \u0643\u0644 \u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u063A\u0631\u0641\u0629 \u062E\u0644\u0627\u0644 \u062A\u062C\u062F\u064A\u062F 2024 \u0644\u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0647\u062F\u0648\u0621 \u0648\u0627\u0644\u0639\u0645\u0644\u064A\u0629: \u0631\u0623\u0633 \u0633\u0631\u064A\u0631 \u0645\u0628\u0637\u0646 \u0628\u062A\u0641\u0627\u0635\u064A\u0644 \u0646\u062D\u0627\u0633\u064A\u0629\u060C \u0648\u0645\u0635\u0627\u0628\u064A\u062D \u0642\u0631\u0627\u0621\u0629 \u062F\u0627\u0641\u0626\u0629\u060C \u0648\u0633\u062A\u0627\u0626\u0631 \u0646\u0627\u0639\u0645\u0629\u060C \u0648\u062E\u0632\u0627\u0646\u0629 \u0645\u062A\u0643\u0627\u0645\u0644\u0629 \u0645\u0639 \u062E\u0632\u0646\u0629 \u0648\u062B\u0644\u0627\u062C\u0629 \u0635\u063A\u064A\u0631\u0629."
    },
    viewType: {
      fr: "Centre historique de Cherchell",
      en: "Historic center of Cherchell",
      ar: "\u0648\u0633\u0637 \u0645\u062F\u064A\u0646\u0629 \u0634\u0631\u0634\u0627\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A"
    },
    basePrice: 10500,
    weekendPrice: 11800,
    minStay: 1,
    maxStay: 30,
    maxGuests: 2,
    beds: {
      fr: "1 grand lit double",
      en: "1 Double bed",
      ar: "\u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C \u0648\u0627\u062D\u062F"
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: "room-double-classic",
    imageUrl: "/images/room-double-classic.jpg",
    galleryUrls: [
      "/images/room-double-classic.jpg",
      "/images/room-twin-heritage.jpg"
    ],
    highlights: [
      {
        fr: "T\xEAte de lit architecturale capitonn\xE9e avec d\xE9tail en laiton",
        en: "Architectural upholstered headboard with brass accent bar",
        ar: "\u0631\u0623\u0633 \u0633\u0631\u064A\u0631 \u0645\u0639\u0645\u0627\u0631\u064A \u0645\u0628\u0637\u0646 \u0628\u0644\u0645\u0633\u0629 \u0646\u062D\u0627\u0633\u064A\u0629"
      },
      {
        fr: "\xC9clairage d\u2019ambiance chaleureux et liseuses ind\xE9pendantes",
        en: "Warm ambient lighting and individual bedside reading lamps",
        ar: "\u0625\u0636\u0627\u0621\u0629 \u062F\u0627\u0641\u0626\u0629 \u0648\u0645\u0635\u0627\u0628\u064A\u062D \u0642\u0631\u0627\u0621\u0629 \u0645\u0633\u062A\u0642\u0644\u0629 \u0628\u062C\u0627\u0646\u0628 \u0627\u0644\u0633\u0631\u064A\u0631"
      },
      {
        fr: "Id\xE9ale pour les voyageurs seuls ou en couple",
        en: "Well suited for solo travelers or couples",
        ar: "\u0645\u0646\u0627\u0633\u0628\u0629 \u0644\u0644\u0645\u0633\u0627\u0641\u0631\u064A\u0646 \u0627\u0644\u0623\u0641\u0631\u0627\u062F \u0623\u0648 \u0627\u0644\u0623\u0632\u0648\u0627\u062C"
      }
    ],
    amenities: [
      { fr: "Climatisation individuelle", en: "Individual climate control", ar: "\u062A\u0643\u064A\u064A\u0641 \u0647\u0648\u0627\u0621 \u0645\u0633\u062A\u0642\u0644" },
      { fr: "T\xE9l\xE9viseur \xE9cran plat", en: "Flat-screen television", ar: "\u062A\u0644\u0641\u0627\u0632 \u0628\u0634\u0627\u0634\u0629 \u0645\u0633\u0637\u062D\u0629" },
      { fr: "Wi-Fi haut d\xE9bit", en: "High-speed Wi-Fi", ar: "\u0648\u0627\u064A \u0641\u0627\u064A \u0639\u0627\u0644\u064A \u0627\u0644\u0633\u0631\u0639\u0629" },
      { fr: "Coffre-fort individuel", en: "In-room safe", ar: "\u062E\u0632\u0646\u0629 \u0634\u062E\u0635\u064A\u0629" },
      { fr: "Mini-r\xE9frig\xE9rateur", en: "Mini-fridge", ar: "\u062B\u0644\u0627\u062C\u0629 \u0635\u063A\u064A\u0631\u0629" },
      { fr: "Rideaux occultants & voilages", en: "Blackout curtains & sheer drapes", ar: "\u0633\u062A\u0627\u0626\u0631 \u0645\u0639\u062A\u0645\u0629 \u0648\u0634\u0641\u0627\u0641\u0629" }
    ],
    operationalRooms: 10,
    availableNow: 10
  },
  {
    slug: "chambre-twin-confort",
    editorialIndex: "03",
    category: "twin",
    name: {
      fr: "Chambre Twin Confort",
      en: "Comfort Twin Room",
      ar: "\u063A\u0631\u0641\u0629 \u062A\u0648\u0623\u0645 \u0645\u0631\u064A\u062D\u0629"
    },
    subtitle: {
      fr: "Deux lits individuels \xB7 Espace bureau \xB7 Fauteuil de lecture",
      en: "Two single beds \xB7 Writing desk \xB7 Reading armchair",
      ar: "\u0633\u0631\u064A\u0631\u0627\u0646 \u0645\u0646\u0641\u0635\u0644\u0627\u0646 \xB7 \u0645\u0643\u062A\u0628 \u0639\u0645\u0644 \xB7 \u0631\u0643\u0646 \u0642\u0631\u0627\u0621\u0629"
    },
    summary: {
      fr: "Une chambre spacieuse dot\xE9e de deux lits s\xE9par\xE9s, d\u2019un bureau lumineux \xE9quip\xE9 d\u2019une lampe coupole en laiton, d\u2019un grand miroir en pied et d\u2019un fauteuil en velours chaleureux.",
      en: "A well-proportioned room featuring two separate beds, a bright oak writing desk with brass dome lamp, a full-length mirror, and a velvet reading armchair.",
      ar: "\u063A\u0631\u0641\u0629 \u0631\u062D\u0628\u0629 \u062A\u0636\u0645 \u0633\u0631\u064A\u0631\u064A\u0646 \u0645\u0646\u0641\u0635\u0644\u064A\u0646 \u0648\u0645\u0643\u062A\u0628\u0627\u064B \u0645\u0636\u064A\u0626\u0627\u064B \u0628\u0645\u0635\u0628\u0627\u062D \u0646\u062D\u0627\u0633\u064A \u0648\u0645\u0631\u0622\u0629 \u0643\u0627\u0645\u0644\u0629 \u0648\u0645\u0642\u0639\u062F \u0627\u0633\u062A\u0631\u0627\u062D\u0629 \u0645\u062E\u0645\u0644\u064A \u062F\u0627\u0641\u0626."
    },
    description: {
      fr: "Con\xE7ue pour accueillir deux voyageurs en toute ind\xE9pendance \u2014 d\xE9placements professionnels, amis ou s\xE9jours d\xE9couverte \xE0 Cherchell \u2014 la Chambre Twin Confort r\xE9unit rangements g\xE9n\xE9reux, coffre-fort, mini-r\xE9frig\xE9rateur, porte-bagages d\xE9di\xE9 et coin caf\xE9.",
      en: "Tailored for two guests seeking independent comfort \u2014 business trips, companions, or heritage visits in Cherchell \u2014 the Comfort Twin Room brings together ample wardrobe space, safe, mini-fridge, luggage bench, and coffee nook.",
      ar: "\u0645\u0646\u0627\u0633\u0628\u0629 \u0644\u0636\u064A\u0641\u064A\u0646 \u064A\u0628\u062D\u062B\u0627\u0646 \u0639\u0646 \u0627\u0644\u0627\u0633\u062A\u0642\u0644\u0627\u0644\u064A\u0629 \u0648\u0627\u0644\u0631\u0627\u062D\u0629 \u0641\u064A \u0631\u062D\u0644\u0627\u062A \u0627\u0644\u0639\u0645\u0644 \u0623\u0648 \u0627\u0644\u0633\u064A\u0627\u062D\u0629 \u0627\u0644\u062B\u0642\u0627\u0641\u064A\u0629 \u0628\u0634\u0631\u0634\u0627\u0644\u060C \u0645\u0639 \u062E\u0632\u0627\u0646\u0629 \u0648\u0627\u0633\u0639\u0629 \u0648\u062E\u0632\u0646\u0629 \u0634\u062E\u0635\u064A\u0629 \u0648\u062B\u0644\u0627\u062C\u0629 \u0635\u063A\u064A\u0631\u0629 \u0648\u062D\u0627\u0645\u0644 \u062D\u0642\u0627\u0626\u0628 \u0648\u0631\u0643\u0646 \u0644\u0644\u0642\u0647\u0648\u0629."
    },
    viewType: {
      fr: "Ville historique ou cour calme",
      en: "Historic town or quiet courtyard",
      ar: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0623\u0648 \u0627\u0644\u0641\u0646\u0627\u0621 \u0627\u0644\u0647\u0627\u062F\u0626"
    },
    basePrice: 11200,
    weekendPrice: 12500,
    minStay: 1,
    maxStay: 30,
    maxGuests: 2,
    beds: {
      fr: "2 lits individuels",
      en: "2 Single beds",
      ar: "\u0633\u0631\u064A\u0631\u0627\u0646 \u0641\u0631\u062F\u064A\u0627\u0646 \u0645\u0646\u0641\u0635\u0644\u0627\u0646"
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: "room-twin-heritage",
    imageUrl: "/images/room-twin-heritage.jpg",
    galleryUrls: [
      "/images/room-twin-heritage.jpg",
      "/images/room-twin-wide.jpg"
    ],
    highlights: [
      {
        fr: "Deux lits individuels ind\xE9pendants avec linge blanc soign\xE9",
        en: "Two independent single beds with crisp white linens",
        ar: "\u0633\u0631\u064A\u0631\u0627\u0646 \u0641\u0631\u062F\u064A\u0627\u0646 \u0645\u0633\u062A\u0642\u0644\u0627\u0646 \u0628\u0628\u064A\u0627\u0636\u0627\u062A \u0628\u064A\u0636\u0627\u0621 \u0646\u0627\u0639\u0645\u0629"
      },
      {
        fr: "Coin salon avec fauteuil velours et table d\u2019appoint cannel\xE9e",
        en: "Lounge corner with velvet armchair and fluted brass side table",
        ar: "\u0631\u0643\u0646 \u062C\u0644\u0648\u0633 \u0628\u0645\u0642\u0639\u062F \u0645\u062E\u0645\u0644\u064A \u0648\u0637\u0627\u0648\u0644\u0629 \u062C\u0627\u0646\u0628\u064A\u0629 \u0623\u0646\u064A\u0642\u0629"
      },
      {
        fr: "Bureau de travail, miroir en pied et espace bagages",
        en: "Dedicated writing desk, full-length mirror, and luggage bench",
        ar: "\u0645\u0643\u062A\u0628 \u0639\u0645\u0644 \u0648\u0645\u0631\u0622\u0629 \u0643\u0627\u0645\u0644\u0629 \u0648\u0645\u0633\u0627\u062D\u0629 \u0645\u062E\u0635\u0635\u0629 \u0644\u0644\u062D\u0642\u0627\u0626\u0628"
      }
    ],
    amenities: [
      { fr: "Climatisation individuelle", en: "Individual climate control", ar: "\u062A\u0643\u064A\u064A\u0641 \u0647\u0648\u0627\u0621 \u0645\u0633\u062A\u0642\u0644" },
      { fr: "T\xE9l\xE9viseur \xE9cran plat", en: "Flat-screen television", ar: "\u062A\u0644\u0641\u0627\u0632 \u0628\u0634\u0627\u0634\u0629 \u0645\u0633\u0637\u062D\u0629" },
      { fr: "Wi-Fi haut d\xE9bit", en: "High-speed Wi-Fi", ar: "\u0648\u0627\u064A \u0641\u0627\u064A \u0639\u0627\u0644\u064A \u0627\u0644\u0633\u0631\u0639\u0629" },
      { fr: "Coffre-fort individuel", en: "In-room safe", ar: "\u062E\u0632\u0646\u0629 \u0634\u062E\u0635\u064A\u0629" },
      { fr: "Mini-r\xE9frig\xE9rateur", en: "Mini-fridge", ar: "\u062B\u0644\u0627\u062C\u0629 \u0635\u063A\u064A\u0631\u0629" },
      { fr: "Plateau de courtoisie", en: "Courtesy tea & coffee tray", ar: "\u0635\u064A\u0646\u064A\u0629 \u0636\u064A\u0627\u0641\u0629 \u0644\u0644\u0634\u0627\u064A \u0648\u0627\u0644\u0642\u0647\u0648\u0629" }
    ],
    operationalRooms: 8,
    availableNow: 8
  },
  {
    slug: "chambre-familiale-triple",
    editorialIndex: "04",
    category: "family",
    name: {
      fr: "Chambre Triple & Familiale",
      en: "Triple & Family Room",
      ar: "\u063A\u0631\u0641\u0629 \u062B\u0644\u0627\u062B\u064A\u0629 \u0648\u0639\u0627\u0626\u0644\u064A\u0629"
    },
    subtitle: {
      fr: "Volumes g\xE9n\xE9reux \xB7 Lit double & lit individuel \xB7 Jusqu\u2019\xE0 3 personnes",
      en: "Generous proportions \xB7 Double & single bed \xB7 Up to 3 guests",
      ar: "\u0645\u0633\u0627\u062D\u0627\u062A \u0631\u062D\u0628\u0629 \xB7 \u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C \u0648\u0633\u0631\u064A\u0631 \u0641\u0631\u062F\u064A \xB7 \u062D\u062A\u0649 3 \u0636\u064A\u0648\u0641"
    },
    summary: {
      fr: "Con\xE7ue pour les familles et petits groupes, cette chambre spacieuse associe un grand lit double et un lit individuel dans un d\xE9cor contemporain aux accents bronze et sable.",
      en: "Designed for families and small groups, this generous room combines a double bed and a single bed within a contemporary bronze-and-sand interior.",
      ar: "\u0645\u0635\u0645\u0645\u0629 \u0644\u0644\u0639\u0627\u0626\u0644\u0627\u062A \u0648\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0627\u0644\u0635\u063A\u064A\u0631\u0629\u060C \u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C \u0643\u0628\u064A\u0631 \u0648\u0633\u0631\u064A\u0631 \u0641\u0631\u062F\u064A \u0641\u064A \u062A\u0635\u0645\u064A\u0645 \u0645\u0639\u0627\u0635\u0631 \u0628\u062F\u0631\u062C\u0627\u062A \u0627\u0644\u0628\u0631\u0648\u0646\u0632 \u0648\u0627\u0644\u0631\u0645\u0644."
    },
    description: {
      fr: "Ses volumes ouverts permettent \xE0 chacun de profiter de son espace : grande t\xEAte de lit continue avec \xE9clairage indirect en corniche, coin salon avec fauteuil velours, bureau complet, grand miroir et rangements adapt\xE9s aux s\xE9jours de plusieurs nuits sur la c\xF4te de Tipasa.",
      en: "Its open proportions offer comfortable living space for every guest: continuous sculpted headboard with warm cove lighting, velvet lounge corner, full writing desk, tall mirror, and generous storage suited to multi-night stays along the Tipasa coast.",
      ar: "\u062A\u0648\u0641\u0631 \u0645\u0633\u0627\u062D\u062A\u0647\u0627 \u0627\u0644\u0631\u062D\u0628\u0629 \u0631\u0627\u062D\u0629 \u062A\u0627\u0645\u0629 \u0644\u0643\u0644 \u0641\u0631\u062F \u0645\u0646 \u0627\u0644\u0639\u0627\u0626\u0644\u0629\u060C \u0645\u0639 \u0625\u0636\u0627\u0621\u0629 \u0645\u062E\u0641\u064A\u0629 \u062F\u0627\u0641\u0626\u0629 \u0648\u0631\u0643\u0646 \u062C\u0644\u0648\u0633 \u0648\u0645\u0643\u062A\u0628 \u0639\u0645\u0644 \u0648\u062E\u0632\u0627\u0626\u0646 \u0648\u0627\u0633\u0639\u0629 \u062A\u0646\u0627\u0633\u0628 \u0627\u0644\u0625\u0642\u0627\u0645\u0627\u062A \u0627\u0644\u0645\u062A\u0639\u062F\u062F\u0629 \u0639\u0644\u0649 \u0633\u0627\u062D\u0644 \u062A\u064A\u0628\u0627\u0632\u0629."
    },
    viewType: {
      fr: "Fa\xE7ade ou c\u0153ur de ville",
      en: "Facade or historic town center",
      ar: "\u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0623\u0648 \u0642\u0644\u0628 \u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A"
    },
    basePrice: 14500,
    weekendPrice: 16200,
    minStay: 1,
    maxStay: 30,
    maxGuests: 3,
    beds: {
      fr: "1 lit double + 1 lit individuel (ou 3 lits simples selon disponibilit\xE9)",
      en: "1 Double bed + 1 Single bed (or 3 single beds subject to availability)",
      ar: "\u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C + \u0633\u0631\u064A\u0631 \u0641\u0631\u062F\u064A (\u0623\u0648 3 \u0623\u0633\u0631\u0651\u0629 \u0641\u0631\u062F\u064A\u0629 \u062D\u0633\u0628 \u0627\u0644\u062A\u0648\u0641\u0631)"
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: "room-family-triple",
    imageUrl: "/images/room-family-triple.jpg",
    galleryUrls: [
      "/images/room-family-triple.jpg",
      "/images/room-triple-spacious.jpg",
      "/images/room-twin-wide.jpg"
    ],
    highlights: [
      {
        fr: "Configuration familiale accueillant confortablement jusqu\u2019\xE0 3 personnes",
        en: "Family configuration comfortably hosting up to 3 guests",
        ar: "\u062A\u0648\u0632\u064A\u0639 \u0639\u0627\u0626\u0644\u064A \u0645\u0631\u064A\u062D \u064A\u0633\u062A\u0648\u0639\u0628 \u062D\u062A\u0649 3 \u0636\u064A\u0648\u0641"
      },
      {
        fr: "Mur d\u2019accent bronze et \xE9clairage architectural en corniche",
        en: "Textured bronze accent wall and architectural cove lighting",
        ar: "\u062C\u062F\u0627\u0631 \u0628\u0631\u0648\u0646\u0632\u064A \u0648\u0625\u0636\u0627\u0621\u0629 \u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0645\u062E\u0641\u064A\u0629"
      },
      {
        fr: "Coin d\xE9tente, bureau spacieux et \xE9quipements complets",
        en: "Seating area, generous desk, and full in-room amenities",
        ar: "\u0631\u0643\u0646 \u0627\u0633\u062A\u0631\u0627\u062D\u0629 \u0648\u0645\u0643\u062A\u0628 \u0648\u0627\u0633\u0639 \u0648\u062A\u062C\u0647\u064A\u0632\u0627\u062A \u0645\u062A\u0643\u0627\u0645\u0644\u0629"
      }
    ],
    amenities: [
      { fr: "Climatisation individuelle", en: "Individual climate control", ar: "\u062A\u0643\u064A\u064A\u0641 \u0647\u0648\u0627\u0621 \u0645\u0633\u062A\u0642\u0644" },
      { fr: "T\xE9l\xE9viseur \xE9cran plat", en: "Flat-screen television", ar: "\u062A\u0644\u0641\u0627\u0632 \u0628\u0634\u0627\u0634\u0629 \u0645\u0633\u0637\u062D\u0629" },
      { fr: "Wi-Fi haut d\xE9bit", en: "High-speed Wi-Fi", ar: "\u0648\u0627\u064A \u0641\u0627\u064A \u0639\u0627\u0644\u064A \u0627\u0644\u0633\u0631\u0639\u0629" },
      { fr: "Coffre-fort individuel", en: "In-room safe", ar: "\u062E\u0632\u0646\u0629 \u0634\u062E\u0635\u064A\u0629" },
      { fr: "Mini-r\xE9frig\xE9rateur", en: "Mini-fridge", ar: "\u062B\u0644\u0627\u062C\u0629 \u0635\u063A\u064A\u0631\u0629" },
      { fr: "Bouilloire & plateau de courtoisie", en: "Kettle & courtesy tray", ar: "\u063A\u0644\u0627\u064A\u0629 \u0648\u0635\u064A\u0646\u064A\u0629 \u0636\u064A\u0627\u0641\u0629" }
    ],
    operationalRooms: 7,
    availableNow: 7
  }
];
var INITIAL_DINING_VENUES = [
  {
    id: "restaurant-cesaree",
    editorialIndex: "01",
    venueType: "restaurant",
    name: {
      fr: "Le Restaurant C\xE9sar\xE9e",
      en: "Le Restaurant C\xE9sar\xE9e",
      ar: "\u0645\u0637\u0639\u0645 \u0633\u064A\u0632\u0627\u0631\u064A"
    },
    setting: {
      fr: "Grande salle en marbre blanc \xB7 Assises ocre dor\xE9 \xB7 Table de l\u2019h\xF4tel",
      en: "White-marble dining hall \xB7 Ochre velvet seating \xB7 Hotel table",
      ar: "\u0642\u0627\u0639\u0629 \u0631\u062E\u0627\u0645\u064A\u0629 \u0628\u064A\u0636\u0627\u0621 \xB7 \u0645\u0642\u0627\u0639\u062F \u0645\u062E\u0645\u0644\u064A\u0629 \u0630\u0647\u0628\u064A\u0629 \xB7 \u0645\u0627\u0626\u062F\u0629 \u0627\u0644\u0641\u0646\u062F\u0642"
    },
    description: {
      fr: "Dans une salle claire habill\xE9e de marbre vein\xE9, de moulures cr\xE8me et de tableaux \xE9voquant Cherchell, Le Restaurant C\xE9sar\xE9e accueille les r\xE9sidents de l\u2019h\xF4tel ainsi que les visiteurs pour les temps de table de la maison.",
      en: "Set within a bright hall of veined white marble, cream paneling, and framed views of Cherchell, Le Restaurant C\xE9sar\xE9e welcomes hotel guests and visitors in an inviting dining room.",
      ar: "\u0641\u064A \u0642\u0627\u0639\u0629 \u0645\u0634\u0631\u0642\u0629 \u0628\u0627\u0644\u0631\u062E\u0627\u0645 \u0627\u0644\u0623\u0628\u064A\u0636 \u0648\u0627\u0644\u0632\u062E\u0627\u0631\u0641 \u0627\u0644\u062C\u062F\u0627\u0631\u064A\u0629 \u0627\u0644\u0647\u0627\u062F\u0626\u0629 \u0648\u0627\u0644\u0644\u0648\u062D\u0627\u062A \u0627\u0644\u0645\u0633\u062A\u0648\u062D\u0627\u0629 \u0645\u0646 \u0634\u0631\u0634\u0627\u0644\u060C \u064A\u0633\u062A\u0642\u0628\u0644 \u0645\u0637\u0639\u0645 \u0633\u064A\u0632\u0627\u0631\u064A \u0646\u0632\u0644\u0627\u0621 \u0627\u0644\u0641\u0646\u062F\u0642 \u0648\u0627\u0644\u0632\u0648\u0627\u0631 \u0641\u064A \u0623\u062C\u0648\u0627\u0621 \u0623\u0646\u064A\u0642\u0629 \u0648\u0645\u0631\u064A\u062D\u0629."
    },
    hours: {
      fr: "Horaires de service g\xE9r\xE9s par la direction \u2014 communiqu\xE9s sur confirmation \xE0 la r\xE9ception",
      en: "Service hours managed by hotel administration \u2014 confirmed directly by reception",
      ar: "\u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u062E\u062F\u0645\u0629 \u062A\u064F\u062F\u0627\u0631 \u0645\u0646 \u0642\u0650\u0628\u0644 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0648\u062A\u064F\u0624\u0643\u062F \u0645\u0628\u0627\u0634\u0631\u0629 \u0639\u0628\u0631 \u0645\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644"
    },
    hoursConfirmed: false,
    menuNote: {
      fr: "La carte saisonni\xE8re et les tarifs de restauration sont publi\xE9s et mis \xE0 jour directement depuis l\u2019espace d\u2019administration de l\u2019h\xF4tel.",
      en: "The seasonal menu and dining tariffs are published and updated directly from the hotel administration CMS.",
      ar: "\u062A\u064F\u062D\u062F\u0651\u062B \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0637\u0639\u0627\u0645 \u0627\u0644\u0645\u0648\u0633\u0645\u064A\u0629 \u0648\u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0645\u0628\u0627\u0634\u0631\u0629 \u0639\u0628\u0631 \u0646\u0638\u0627\u0645 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u062E\u0627\u0635 \u0628\u0627\u0644\u0641\u0646\u062F\u0642."
    },
    menuCategories: [],
    photoId: "restaurant-hall",
    imageUrl: "/images/restaurant-hall.jpg"
  },
  {
    id: "salon-de-the-cesaree",
    editorialIndex: "02",
    venueType: "cafe",
    name: {
      fr: "Le Caf\xE9 & Salon de Th\xE9",
      en: "Caf\xE9 & Tea Salon",
      ar: "\u0627\u0644\u0645\u0642\u0647\u0649 \u0648\u0635\u0627\u0644\u0648\u0646 \u0627\u0644\u0634\u0627\u064A"
    },
    setting: {
      fr: "Espace de convivialit\xE9 \xB7 Pause matinale et apr\xE8s-midi \xE0 Cherchell",
      en: "Convivial lounge \xB7 Morning coffee and afternoon tea in Cherchell",
      ar: "\u0641\u0636\u0627\u0621 \u0636\u064A\u0627\u0641\u0629 \u0647\u0627\u062F\u0626 \xB7 \u0642\u0647\u0648\u0629 \u0627\u0644\u0635\u0628\u0627\u062D \u0648\u0634\u0627\u064A \u0627\u0644\u0645\u0633\u0627\u0621 \u0641\u064A \u0634\u0631\u0634\u0627\u0644"
    },
    description: {
      fr: "Con\xE7u comme un prolongement calme de la r\xE9ception, le Caf\xE9 & Salon de Th\xE9 offre un cadre reposant pour savourer une pause caf\xE9, pr\xE9parer une visite arch\xE9ologique ou recevoir un \xE9change professionnel en toute discr\xE9tion.",
      en: "Conceived as a quiet extension of the lobby, the Caf\xE9 & Tea Salon offers a calm setting for morning coffee, planning a visit to Cherchell\u2019s archaeological sites, or holding an unhurried conversation.",
      ar: "\u0627\u0645\u062A\u062F\u0627\u062F \u0647\u0627\u062F\u0626 \u0644\u0628\u0647\u0648 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644\u060C \u064A\u0648\u0641\u0631 \u0627\u0644\u0645\u0642\u0647\u0649 \u0648\u0635\u0627\u0644\u0648\u0646 \u0627\u0644\u0634\u0627\u064A \u0623\u062C\u0648\u0627\u0621 \u0645\u0631\u064A\u062D\u0629 \u0644\u0627\u062D\u062A\u0633\u0627\u0621 \u0627\u0644\u0642\u0647\u0648\u0629 \u0623\u0648 \u0627\u0644\u062A\u062D\u0636\u064A\u0631 \u0644\u0632\u064A\u0627\u0631\u0629 \u0627\u0644\u0645\u0639\u0627\u0644\u0645 \u0627\u0644\u0623\u062B\u0631\u064A\u0629 \u0641\u064A \u0634\u0631\u0634\u0627\u0644 \u0623\u0648 \u0625\u062C\u0631\u0627\u0621 \u0644\u0642\u0627\u0621\u0627\u062A \u0647\u0627\u062F\u0626\u0629."
    },
    hours: {
      fr: "Horaires d\u2019ouverture configurables par la direction de l\u2019\xE9tablissement",
      en: "Opening hours configurable by hotel management",
      ar: "\u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0639\u0645\u0644 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u062A\u062D\u062F\u064A\u062B \u0645\u0646 \u0637\u0631\u0641 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0641\u0646\u062F\u0642"
    },
    hoursConfirmed: false,
    menuNote: {
      fr: "S\xE9lection de boissons chaudes, rafra\xEEchissements et douceurs \xE0 consulter sur place ou d\xE8s publication de la carte officielle.",
      en: "Selection of hot beverages, refreshments, and pastries available on site once published by management.",
      ar: "\u062A\u0634\u0643\u064A\u0644\u0629 \u0645\u0646 \u0627\u0644\u0645\u0634\u0631\u0648\u0628\u0627\u062A \u0627\u0644\u0633\u0627\u062E\u0646\u0629 \u0648\u0627\u0644\u0645\u0631\u0637\u0628\u0627\u062A \u0648\u0627\u0644\u062D\u0644\u0648\u064A\u0627\u062A \u0645\u062A\u0627\u062D\u0629 \u0641\u064A \u0627\u0644\u0645\u0643\u0627\u0646 \u0641\u0648\u0631 \u0627\u0639\u062A\u0645\u0627\u062F \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0631\u0633\u0645\u064A\u0629."
    },
    menuCategories: [],
    photoId: "facade-night",
    imageUrl: "/images/facade-night.jpg"
  }
];
var INITIAL_EVENT_SPACES = [
  {
    id: "salle-evenements-cesaree",
    name: {
      fr: "Espace R\xE9ceptions & Conf\xE9rences",
      en: "Events & Conference Hall",
      ar: "\u0642\u0627\u0639\u0629 \u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0627\u062A \u0648\u0627\u0644\u0645\u0624\u062A\u0645\u0631\u0627\u062A"
    },
    category: "conference",
    description: {
      fr: "L\u2019H\xF4tel C\xE9sar\xE9e dispose d\u2019un espace modulable d\xE9di\xE9 aux rencontres professionnelles, journ\xE9es d\u2019\xE9tude, colloques culturels et r\xE9ceptions priv\xE9es au c\u0153ur de Cherchell, avec possibilit\xE9 d\u2019h\xE9bergement sur place.",
      en: "H\xF4tel C\xE9sar\xE9e offers a versatile venue dedicated to business meetings, study days, cultural gatherings, and private receptions in central Cherchell, paired with on-site accommodation.",
      ar: "\u064A\u0648\u0641\u0631 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0641\u0636\u0627\u0621\u064B \u0645\u0631\u0646\u0627\u064B \u0645\u062E\u0635\u0635\u0627\u064B \u0644\u0644\u0627\u062C\u062A\u0645\u0627\u0639\u0627\u062A \u0627\u0644\u0645\u0647\u0646\u064A\u0629 \u0648\u0627\u0644\u0623\u064A\u0627\u0645 \u0627\u0644\u062F\u0631\u0627\u0633\u064A\u0629 \u0648\u0627\u0644\u0644\u0642\u0627\u0621\u0627\u062A \u0627\u0644\u062B\u0642\u0627\u0641\u064A\u0629 \u0648\u062D\u0641\u0644\u0627\u062A \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u062E\u0627\u0635\u0629 \u0641\u064A \u0642\u0644\u0628 \u0634\u0631\u0634\u0627\u0644\u060C \u0645\u0639 \u0625\u0645\u0643\u0627\u0646\u064A\u0629 \u0627\u0644\u0625\u0642\u0627\u0645\u0629 \u0628\u0627\u0644\u0645\u0648\u0642\u0639."
    },
    setupOptions: [
      { fr: "Conf\xE9rences & s\xE9minaires", en: "Conferences & seminars", ar: "\u0627\u0644\u0645\u0624\u062A\u0645\u0631\u0627\u062A \u0648\u0627\u0644\u0646\u062F\u0648\u0627\u062A" },
      { fr: "R\xE9unions de direction", en: "Executive meetings", ar: "\u0627\u062C\u062A\u0645\u0627\u0639\u0627\u062A \u0627\u0644\u0625\u062F\u0627\u0631\u0629" },
      { fr: "R\xE9ceptions priv\xE9es & d\xEEners", en: "Private receptions & dinners", ar: "\u062D\u0641\u0644\u0627\u062A \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0648\u0627\u0644\u0645\u0622\u062F\u0628 \u0627\u0644\u062E\u0627\u0635\u0629" },
      { fr: "Rencontres culturelles", en: "Cultural gatherings", ar: "\u0627\u0644\u0644\u0642\u0627\u0621\u0627\u062A \u0648\u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0627\u062A \u0627\u0644\u062B\u0642\u0627\u0641\u064A\u0629" }
    ],
    capacityNote: {
      fr: "Capacit\xE9 exacte et configurations (th\xE9\xE2tre, U, banquet) confirm\xE9es sur demande et \xE9ditables depuis le CMS de la direction.",
      en: "Exact capacity and seating layouts (theatre, U-shape, banquet) confirmed upon inquiry and editable from the management CMS.",
      ar: "\u064A\u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0633\u0639\u0629 \u0627\u0644\u062F\u0642\u064A\u0642\u0629 \u0648\u062A\u0631\u062A\u064A\u0628\u0627\u062A \u0627\u0644\u0642\u0627\u0639\u0629 \u062D\u0633\u0628 \u0627\u0644\u0637\u0644\u0628 \u0648\u0647\u064A \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u062A\u0639\u062F\u064A\u0644 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0641\u0646\u062F\u0642."
    },
    capacityConfirmed: false,
    imageUrl: "/images/restaurant-hall.jpg"
  },
  {
    id: "privatisation-table",
    name: {
      fr: "D\xE9jeuners & D\xEEners de Groupe au Restaurant",
      en: "Group Dining & Private Tables",
      ar: "\u0645\u0622\u062F\u0628 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0648\u0627\u0644\u0637\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u062E\u0627\u0635\u0629"
    },
    category: "reception",
    description: {
      fr: "Pour les d\xE9l\xE9gations, familles ou \xE9v\xE9nements d\u2019entreprise, la salle du restaurant peut \xEAtre am\xE9nag\xE9e sur mesure en coordination avec notre \xE9quipe de direction et de restauration.",
      en: "For visiting delegations, family gatherings, or corporate hospitality, our marble dining room can be tailored in coordination with our management and dining team.",
      ar: "\u0644\u0644\u0648\u0641\u0648\u062F \u0648\u0627\u0644\u0639\u0627\u0626\u0644\u0627\u062A \u0648\u0627\u0644\u0645\u0624\u0633\u0633\u0627\u062A\u060C \u064A\u0645\u0643\u0646 \u062A\u0647\u064A\u0626\u0629 \u0642\u0627\u0639\u0629 \u0627\u0644\u0645\u0637\u0639\u0645 \u062D\u0633\u0628 \u0627\u0644\u0637\u0644\u0628 \u0628\u0627\u0644\u062A\u0646\u0633\u064A\u0642 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0645\u0639 \u0641\u0631\u064A\u0642 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0648\u0627\u0644\u0645\u0637\u0628\u062E."
    },
    setupOptions: [
      { fr: "D\xE9jeuners officiels & d\xE9l\xE9gations", en: "Official & delegation lunches", ar: "\u0645\u0622\u062F\u0628 \u0627\u0644\u0648\u0641\u0648\u062F \u0627\u0644\u0631\u0633\u0645\u064A\u0629" },
      { fr: "C\xE9l\xE9brations familiales", en: "Family celebrations", ar: "\u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0627\u062A \u0627\u0644\u0639\u0627\u0626\u0644\u064A\u0629" },
      { fr: "Pauses caf\xE9 & cocktails d\u2019accueil", en: "Coffee breaks & welcome refreshments", ar: "\u0627\u0633\u062A\u0631\u0627\u062D\u0627\u062A \u0627\u0644\u0642\u0647\u0648\u0629 \u0648\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644" }
    ],
    capacityNote: {
      fr: "Nombre de couverts et menus d\xE9di\xE9s \xE9tablis sur devis personnalis\xE9 aupr\xE8s de la direction.",
      en: "Seating count and custom menus arranged by tailored quotation with hotel management.",
      ar: "\u064A\u062A\u0645 \u062A\u062D\u062F\u064A\u062F \u0639\u062F\u062F \u0627\u0644\u0645\u0642\u0627\u0639\u062F \u0648\u0627\u0644\u0642\u0648\u0627\u0626\u0645 \u0627\u0644\u062E\u0627\u0635\u0629 \u0648\u0641\u0642 \u0639\u0631\u0636 \u0645\u062E\u0635\u0635 \u0645\u0646 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0641\u0646\u062F\u0642."
    },
    capacityConfirmed: false,
    imageUrl: "/images/facade-night.jpg"
  }
];

// server/seed.ts
var PHYSICAL_ROOMS_SEED = [
  // 1er Étage — Chambres Doubles & Twin
  { roomNumber: "101", floor: 1, slug: "chambre-double-classique", wing: "Aile Centre Historique" },
  { roomNumber: "102", floor: 1, slug: "chambre-double-classique", wing: "Aile Centre Historique" },
  { roomNumber: "103", floor: 1, slug: "chambre-double-classique", wing: "Aile Centre Historique" },
  { roomNumber: "104", floor: 1, slug: "chambre-double-classique", wing: "Aile Cour Int\xE9rieure" },
  { roomNumber: "105", floor: 1, slug: "chambre-double-classique", wing: "Aile Cour Int\xE9rieure" },
  { roomNumber: "106", floor: 1, slug: "chambre-twin-confort", wing: "Aile Centre Historique" },
  { roomNumber: "107", floor: 1, slug: "chambre-twin-confort", wing: "Aile Centre Historique" },
  { roomNumber: "108", floor: 1, slug: "chambre-twin-confort", wing: "Aile Cour Int\xE9rieure" },
  { roomNumber: "109", floor: 1, slug: "chambre-familiale-triple", wing: "Aile Familiale" },
  { roomNumber: "110", floor: 1, slug: "chambre-familiale-triple", wing: "Aile Familiale" },
  // 2e Étage — Façades Balcons, Doubles, Twin & Familiales
  { roomNumber: "201", floor: 2, slug: "chambre-balcon-vue-mer", wing: "Fa\xE7ade Place Romaine" },
  { roomNumber: "202", floor: 2, slug: "chambre-balcon-vue-mer", wing: "Fa\xE7ade Place Romaine" },
  { roomNumber: "203", floor: 2, slug: "chambre-balcon-vue-mer", wing: "Fa\xE7ade Place Romaine" },
  { roomNumber: "204", floor: 2, slug: "chambre-double-classique", wing: "Aile Centre Historique" },
  { roomNumber: "205", floor: 2, slug: "chambre-double-classique", wing: "Aile Centre Historique" },
  { roomNumber: "206", floor: 2, slug: "chambre-double-classique", wing: "Aile Cour Int\xE9rieure" },
  { roomNumber: "207", floor: 2, slug: "chambre-twin-confort", wing: "Aile Centre Historique" },
  { roomNumber: "208", floor: 2, slug: "chambre-twin-confort", wing: "Aile Centre Historique" },
  { roomNumber: "209", floor: 2, slug: "chambre-twin-confort", wing: "Aile Cour Int\xE9rieure" },
  { roomNumber: "210", floor: 2, slug: "chambre-familiale-triple", wing: "Aile Familiale" },
  { roomNumber: "211", floor: 2, slug: "chambre-familiale-triple", wing: "Aile Familiale" },
  // 3e Étage — Balcons Supérieurs Vue Phare & Mer, Doubles, Twin & Familiales
  { roomNumber: "301", floor: 3, slug: "chambre-balcon-vue-mer", wing: "Fa\xE7ade Phare & Mer" },
  { roomNumber: "302", floor: 3, slug: "chambre-balcon-vue-mer", wing: "Fa\xE7ade Phare & Mer" },
  { roomNumber: "303", floor: 3, slug: "chambre-balcon-vue-mer", wing: "Fa\xE7ade Phare & Mer" },
  { roomNumber: "304", floor: 3, slug: "chambre-double-classique", wing: "Aile Centre Historique" },
  { roomNumber: "305", floor: 3, slug: "chambre-double-classique", wing: "Aile Centre Historique" },
  { roomNumber: "306", floor: 3, slug: "chambre-twin-confort", wing: "Aile Centre Historique" },
  { roomNumber: "307", floor: 3, slug: "chambre-twin-confort", wing: "Aile Cour Int\xE9rieure" },
  { roomNumber: "308", floor: 3, slug: "chambre-familiale-triple", wing: "Aile Familiale" },
  { roomNumber: "309", floor: 3, slug: "chambre-familiale-triple", wing: "Aile Familiale" },
  { roomNumber: "310", floor: 3, slug: "chambre-familiale-triple", wing: "Aile Familiale" }
];
var DEFAULT_CMS_SECTIONS = {
  hero: {
    headlineFr: "L\u2019H\xE9ritage de C\xE9sar\xE9e",
    headlineEn: "The Heritage of C\xE9sar\xE9e",
    headlineAr: "\u0625\u0631\u062B \u0633\u064A\u0632\u0627\u0631\u064A \u0627\u0644\u0639\u0631\u064A\u0642",
    subheadlineFr: "Un s\xE9jour intemporel au c\u0153ur de Cherchell. Demeure historique r\xE9habilit\xE9e en 2024 face \xE0 la place arbor\xE9e, au phare et \xE0 la M\xE9diterran\xE9e.",
    subheadlineEn: "A timeless stay in the heart of Cherchell. Historic landmark restored in 2024 overlooking the square, the lighthouse, and the Mediterranean.",
    subheadlineAr: "\u0625\u0642\u0627\u0645\u0629 \u062E\u0627\u0644\u062F\u0629 \u0641\u064A \u0642\u0644\u0628 \u0634\u0631\u0634\u0627\u0644. \u0635\u0631\u062D \u062A\u0627\u0631\u064A\u062E\u064A \u0623\u064F\u0639\u064A\u062F \u062A\u0623\u0647\u064A\u0644\u0647 \u0641\u064A \u0639\u0627\u0645 2024 \u0628\u0625\u0637\u0644\u0627\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u0627\u062D\u0629 \u0627\u0644\u062E\u0636\u0631\u0627\u0621 \u0648\u0627\u0644\u0645\u0646\u0627\u0631\u0629 \u0648\u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637."
  },
  heritage: {
    titleFr: "Un h\xE9ritage ancr\xE9 dans le temps",
    titleEn: "A heritage rooted in time",
    titleAr: "\u0625\u0631\u062B \u0645\u062A\u062C\u0630\u0631 \u0641\u064A \u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0648\u0627\u0644\u0632\u0645\u0646",
    leadFr: "\xC9rig\xE9 au c\u0153ur de Cherchell \u2014 l\u2019antique C\xE9sar\xE9e de Maur\xE9tanie \u2014 l\u2019H\xF4tel C\xE9sar\xE9e porte une m\xE9moire architecturale remontant au d\xE9but du XXe si\xE8cle (vers 1910), aujourd\u2019hui r\xE9invent\xE9e pour le voyageur contemporain.",
    leadEn: "Standing at the heart of Cherchell \u2014 ancient Caesarea of Mauretania \u2014 H\xF4tel C\xE9sar\xE9e carries an early twentieth-century architectural legacy (circa 1910), thoughtfully renewed for contemporary hospitality.",
    leadAr: "\u0641\u064A \u0642\u0644\u0628 \u0645\u062F\u064A\u0646\u0629 \u0634\u0631\u0634\u0627\u0644 \u2014 \u0642\u064A\u0635\u0631\u064A\u0629 \u0627\u0644\u0645\u0648\u0631\u064A\u0637\u0627\u0646\u064A\u0629 \u0627\u0644\u0639\u0631\u064A\u0642\u0629 \u2014 \u064A\u062D\u0645\u0644 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0625\u0631\u062B\u0627\u064B \u0645\u0639\u0645\u0627\u0631\u064A\u0627\u064B \u064A\u0639\u0648\u062F \u0625\u0644\u0649 \u0645\u0637\u0644\u0639 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0639\u0634\u0631\u064A\u0646 (\u062D\u0648\u0627\u0644\u064A \u0639\u0627\u0645 1910)\u060C \u0623\u064F\u0639\u064A\u062F \u0625\u062D\u064A\u0627\u0624\u0647 \u0644\u064A\u0644\u0628\u064A \u062A\u0637\u0644\u0639\u0627\u062A \u0627\u0644\u0636\u064A\u0627\u0641\u0629 \u0627\u0644\u0645\u0639\u0627\u0635\u0631\u0629.",
    bodyFr: "Rouvert en septembre 2024 apr\xE8s une r\xE9habilitation d\u2019envergure respectueuse de sa fa\xE7ade \xE0 arcades et de ses ferronneries, l\u2019\xE9tablissement conjugue caract\xE8re historique, chambres lumineuses et accueil attentif.",
    bodyEn: "Reopened in September 2024 following an extensive restoration faithful to its arched facade and wrought-iron balconies, the hotel brings together architectural heritage, sunlit modern rooms, and attentive hospitality.",
    bodyAr: "\u0623\u064F\u0639\u064A\u062F \u0627\u0641\u062A\u062A\u0627\u062D \u0627\u0644\u0641\u0646\u062F\u0642 \u0641\u064A \u0633\u0628\u062A\u0645\u0628\u0631 2024 \u0628\u0639\u062F \u0639\u0645\u0644\u064A\u0629 \u062A\u0631\u0645\u064A\u0645 \u0634\u0627\u0645\u0644\u0629 \u062D\u0627\u0641\u0638\u062A \u0639\u0644\u0649 \u0648\u0627\u062C\u0647\u062A\u0647 \u0630\u0627\u062A \u0627\u0644\u0623\u0642\u0648\u0627\u0633 \u0648\u0634\u0631\u0641\u0627\u062A\u0647 \u0627\u0644\u062D\u062F\u064A\u062F\u064A\u0629\u060C \u0644\u064A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0639\u0631\u0627\u0642\u0629 \u0627\u0644\u0645\u0643\u0627\u0646 \u0648\u0631\u0627\u062D\u0629 \u0627\u0644\u063A\u0631\u0641 \u0627\u0644\u0639\u0635\u0631\u064A\u0629 \u0648\u062D\u0641\u0627\u0648\u0629 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644.",
    noteVerificationFr: "Chronologie patrimoniale \xE9ditable depuis l\u2019espace d\u2019administration pour validation finale par la direction."
  },
  announcement: {
    enabled: false,
    textFr: "",
    textEn: "",
    textAr: "",
    ctaLink: "/booking"
  }
};
async function seedInitialData() {
  const db = getDb();
  const counts = await db.prepare(
    `SELECT
        (SELECT COUNT(*) FROM users) as users_c,
        (SELECT COUNT(*) FROM room_types) as rt_c,
        (SELECT COUNT(*) FROM rooms) as rooms_c,
        (SELECT COUNT(*) FROM gallery_items) as gal_c,
        (SELECT COUNT(*) FROM dining_venues) as dining_c,
        (SELECT COUNT(*) FROM event_spaces) as ev_c,
        (SELECT COUNT(*) FROM hotel_services) as svc_c,
        (SELECT COUNT(*) FROM hotel_settings) as cfg_c,
        (SELECT COUNT(*) FROM cms_content) as cms_c,
        (SELECT COUNT(*) FROM ai_faqs) as faq_c`
  ).get();
  if (Number(counts?.users_c || 0) === 0) {
    const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || "Cesaree@2026!";
    const staffPassword = process.env.STAFF_INITIAL_PASSWORD || "CesareeStaff@2026!";
    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (full_name, email, phone, password_hash, role, permissions_json, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    );
    await insertUser.run(
      "Direction H\xF4tel C\xE9sar\xE9e",
      "direction@hotel-cesaree.dz",
      "+213 24 33 34 39",
      hashPassword(adminPassword),
      "super_admin",
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.super_admin)
    );
    await insertUser.run(
      "Karim Mansouri",
      "manager@hotel-cesaree.dz",
      "",
      hashPassword(staffPassword),
      "hotel_manager",
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.hotel_manager)
    );
    await insertUser.run(
      "Yasmine Boudiaf",
      "reception@hotel-cesaree.dz",
      "",
      hashPassword(staffPassword),
      "receptionist",
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.receptionist)
    );
    await insertUser.run(
      "Nadia Khelifi",
      "housekeeping@hotel-cesaree.dz",
      "",
      hashPassword(staffPassword),
      "housekeeping_staff",
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.housekeeping_staff)
    );
    await insertUser.run(
      "Salim Benmoussa",
      "finance@hotel-cesaree.dz",
      "",
      hashPassword(staffPassword),
      "accountant",
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.accountant)
    );
  }
  if (Number(counts?.rt_c || 0) < INITIAL_ROOM_CATEGORIES.length) {
    const insertRt = db.prepare(
      `INSERT OR IGNORE INTO room_types (
        slug, editorial_index, category,
        name_en, name_fr, name_ar,
        subtitle_en, subtitle_fr, subtitle_ar,
        summary_en, summary_fr, summary_ar,
        description_en, description_fr, description_ar,
        view_en, view_fr, view_ar,
        base_price, weekend_price, min_stay, max_stay, max_guests,
        beds_en, beds_fr, beds_ar, size_sqm, rate_confirmed,
        primary_photo_id, image_url, gallery_json, highlights_json, amenities_json,
        is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (let i = 0; i < INITIAL_ROOM_CATEGORIES.length; i++) {
      const r = INITIAL_ROOM_CATEGORIES[i];
      await insertRt.run(
        r.slug,
        r.editorialIndex,
        r.category,
        r.name.en,
        r.name.fr,
        r.name.ar,
        r.subtitle.en,
        r.subtitle.fr,
        r.subtitle.ar,
        r.summary.en,
        r.summary.fr,
        r.summary.ar,
        r.description.en,
        r.description.fr,
        r.description.ar,
        r.viewType.en,
        r.viewType.fr,
        r.viewType.ar,
        r.basePrice,
        r.weekendPrice,
        r.minStay,
        r.maxStay,
        r.maxGuests,
        r.beds.en,
        r.beds.fr,
        r.beds.ar,
        r.sizeSqm,
        r.rateConfirmed ? 1 : 0,
        r.primaryPhotoId,
        r.imageUrl,
        JSON.stringify(r.galleryUrls),
        JSON.stringify(r.highlights),
        JSON.stringify(r.amenities),
        i + 1
      );
    }
  }
  if (Number(counts?.rooms_c || 0) === 0) {
    const insertRoom = db.prepare(
      `INSERT OR IGNORE INTO rooms (room_number, floor, room_type_slug, wing, status, housekeeping_status)
       VALUES (?, ?, ?, ?, 'Available', 'Clean')`
    );
    for (const rm of PHYSICAL_ROOMS_SEED) {
      await insertRoom.run(rm.roomNumber, rm.floor, rm.slug, rm.wing);
    }
  }
  if (Number(counts?.gal_c || 0) < HOTEL_PHOTOS.length) {
    const insertGal = db.prepare(
      `INSERT OR IGNORE INTO gallery_items (
        id, src, figure_number, category, aspect,
        alt_en, alt_fr, alt_ar,
        caption_en, caption_fr, caption_ar,
        location_en, location_fr, location_ar,
        sort_order, is_visible
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    for (let i = 0; i < HOTEL_PHOTOS.length; i++) {
      const p = HOTEL_PHOTOS[i];
      await insertGal.run(
        p.id,
        p.src,
        p.figureNumber,
        p.category,
        p.aspect,
        p.alt.en,
        p.alt.fr,
        p.alt.ar,
        p.caption.en,
        p.caption.fr,
        p.caption.ar,
        p.locationNote.en,
        p.locationNote.fr,
        p.locationNote.ar,
        i + 1
      );
    }
  }
  if (Number(counts?.dining_c || 0) < INITIAL_DINING_VENUES.length) {
    const insertDining = db.prepare(
      `INSERT OR IGNORE INTO dining_venues (
        id, editorial_index, venue_type,
        name_en, name_fr, name_ar,
        setting_en, setting_fr, setting_ar,
        description_en, description_fr, description_ar,
        hours_en, hours_fr, hours_ar,
        menu_note_en, menu_note_fr, menu_note_ar,
        menu_categories_json, hours_confirmed, photo_id, image_url, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (let i = 0; i < INITIAL_DINING_VENUES.length; i++) {
      const d = INITIAL_DINING_VENUES[i];
      await insertDining.run(
        d.id,
        d.editorialIndex,
        d.venueType,
        d.name.en,
        d.name.fr,
        d.name.ar,
        d.setting.en,
        d.setting.fr,
        d.setting.ar,
        d.description.en,
        d.description.fr,
        d.description.ar,
        d.hours.en,
        d.hours.fr,
        d.hours.ar,
        d.menuNote.en,
        d.menuNote.fr,
        d.menuNote.ar,
        JSON.stringify(d.menuCategories),
        d.hoursConfirmed ? 1 : 0,
        d.photoId,
        d.imageUrl,
        i + 1
      );
    }
  }
  if (Number(counts?.ev_c || 0) < INITIAL_EVENT_SPACES.length) {
    const insertEv = db.prepare(
      `INSERT OR IGNORE INTO event_spaces (
        id, name_en, name_fr, name_ar, category,
        description_en, description_fr, description_ar,
        setup_options_json, capacity_note_en, capacity_note_fr, capacity_note_ar,
        capacity_confirmed, image_url, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (let i = 0; i < INITIAL_EVENT_SPACES.length; i++) {
      const ev = INITIAL_EVENT_SPACES[i];
      await insertEv.run(
        ev.id,
        ev.name.en,
        ev.name.fr,
        ev.name.ar,
        ev.category,
        ev.description.en,
        ev.description.fr,
        ev.description.ar,
        JSON.stringify(ev.setupOptions),
        ev.capacityNote.en,
        ev.capacityNote.fr,
        ev.capacityNote.ar,
        ev.capacityConfirmed ? 1 : 0,
        ev.imageUrl,
        i + 1
      );
    }
  }
  if (Number(counts?.svc_c || 0) === 0) {
    const insertSvc = db.prepare(
      `INSERT OR IGNORE INTO hotel_services (
        code, name_en, name_fr, name_ar, category,
        description_en, description_fr, description_ar,
        price, billing, is_offered, is_enabled, schedule
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`
    );
    await insertSvc.run(
      "wifi-haut-debit",
      "Complimentary High-Speed Wi-Fi",
      "Wi-Fi Haut D\xE9bit Offert",
      "\u0648\u0627\u064A \u0641\u0627\u064A \u0639\u0627\u0644\u064A \u0627\u0644\u0633\u0631\u0639\u0629 \u0645\u062C\u0627\u0646\u064A",
      "Connectivity",
      "Complimentary wireless access throughout guest rooms and common spaces.",
      "Acc\xE8s sans fil offert dans toutes les chambres et espaces communs.",
      "\u0627\u062A\u0635\u0627\u0644 \u0644\u0627\u0633\u0644\u0643\u064A \u0645\u062C\u0627\u0646\u064A \u0641\u064A \u062C\u0645\u064A\u0639 \u0627\u0644\u063A\u0631\u0641 \u0648\u0627\u0644\u0645\u0631\u0627\u0641\u0642 \u0627\u0644\u0645\u0634\u062A\u0631\u0643\u0629.",
      0,
      "per_stay",
      "24h/24"
    );
    await insertSvc.run(
      "reception-24h",
      "24-Hour Reception & Heritage Concierge",
      "R\xE9ception 24h/24 & Conciergerie",
      "\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0639\u0644\u0649 \u0645\u062F\u0627\u0631 \u0627\u0644\u0633\u0627\u0639\u0629 \u0648\u062E\u062F\u0645\u0629 \u0627\u0644\u0643\u0648\u0646\u0633\u064A\u0631\u062C",
      "Hospitality",
      "Front desk welcome, local Cherchell orientation, and stay coordination.",
      "Accueil permanent, conseils culturels sur Cherchell et suivi du s\xE9jour.",
      "\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u062F\u0627\u0626\u0645 \u0648\u0625\u0631\u0634\u0627\u062F \u0633\u064A\u0627\u062D\u064A \u0644\u0645\u0639\u0627\u0644\u0645 \u0634\u0631\u0634\u0627\u0644 \u0648\u0645\u062A\u0627\u0628\u0639\u0629 \u0634\u0624\u0648\u0646 \u0627\u0644\u0625\u0642\u0627\u0645\u0629.",
      0,
      "per_stay",
      "24h/24"
    );
    await insertSvc.run(
      "lit-bebe",
      "Baby Crib on Request",
      "Lit B\xE9b\xE9 sur Demande",
      "\u0633\u0631\u064A\u0631 \u0623\u0637\u0641\u0627\u0644 \u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628",
      "Family",
      "Prepared in-room prior to arrival upon advance request (subject to availability).",
      "Install\xE9 en chambre avant votre arriv\xE9e sur demande pr\xE9alable (selon disponibilit\xE9).",
      "\u064A\u064F\u062C\u0647\u0632 \u0641\u064A \u0627\u0644\u063A\u0631\u0641\u0629 \u0642\u0628\u0644 \u0627\u0644\u0648\u0635\u0648\u0644 \u0628\u0646\u0627\u0621\u064B \u0639\u0644\u0649 \u0637\u0644\u0628 \u0645\u0633\u0628\u0642 (\u062D\u0633\u0628 \u0627\u0644\u062A\u0648\u0641\u0631).",
      0,
      "per_stay",
      "Sur demande"
    );
    await insertSvc.run(
      "depart-tardif",
      "Late Check-Out Request",
      "Demande de D\xE9part Tardif",
      "\u0637\u0644\u0628 \u0645\u063A\u0627\u062F\u0631\u0629 \u0645\u062A\u0623\u062E\u0631\u0629",
      "Hospitality",
      "Subject to same-day availability; fee configurable by hotel management.",
      "Selon disponibilit\xE9 du jour ; tarif configurable par la direction.",
      "\u062D\u0633\u0628 \u0627\u0644\u062A\u0648\u0641\u0631 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u064A\u0648\u0645\u061B \u0627\u0644\u0631\u0633\u0648\u0645 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u062A\u062D\u062F\u064A\u062F \u0645\u0646 \u0637\u0631\u0641 \u0627\u0644\u0625\u062F\u0627\u0631\u0629.",
      2500,
      "per_stay",
      "Sur confirmation"
    );
  }
  if (Number(counts?.cfg_c || 0) === 0) {
    await db.prepare(`INSERT OR IGNORE INTO hotel_settings (key, value_json) VALUES ('general', ?)`).run(JSON.stringify(DEFAULT_CESAREE_SETTINGS));
    await db.prepare(`INSERT OR IGNORE INTO hotel_settings (key, value_json) VALUES ('ai_config', ?)`).run(JSON.stringify(DEFAULT_AI_CONCIERGE_SETTINGS));
  } else {
    await db.prepare(`INSERT OR IGNORE INTO hotel_settings (key, value_json) VALUES ('ai_config', ?)`).run(JSON.stringify(DEFAULT_AI_CONCIERGE_SETTINGS));
  }
  if (Number(counts?.cms_c || 0) === 0) {
    const insertCms = db.prepare(
      `INSERT OR IGNORE INTO cms_content (section_key, draft_json, published_json) VALUES (?, ?, ?)`
    );
    for (const [key, val] of Object.entries(DEFAULT_CMS_SECTIONS)) {
      const json = JSON.stringify(val);
      await insertCms.run(key, json, json);
    }
  }
  if (Number(counts?.faq_c || 0) === 0) {
    const insertFaq = db.prepare(
      `INSERT INTO ai_faqs (
        category, question_en, question_fr, question_ar,
        answer_en, answer_fr, answer_ar, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    await insertFaq.run(
      "Location",
      "Where is H\xF4tel C\xE9sar\xE9e located in Cherchell?",
      "O\xF9 se situe l\u2019H\xF4tel C\xE9sar\xE9e \xE0 Cherchell ?",
      "\u0623\u064A\u0646 \u064A\u0642\u0639 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0641\u064A \u0634\u0631\u0634\u0627\u0644\u061F",
      "H\xF4tel C\xE9sar\xE9e is located on Rue Abdelhak Noufi in the historic center of Cherchell (Tipasa Province, Algeria), near the Roman Square and the National Public Museum of Cherchell.",
      "L\u2019H\xF4tel C\xE9sar\xE9e se situe Rue Abdelhak Noufi, en plein centre historique de Cherchell (Wilaya de Tipasa, Alg\xE9rie), \xE0 proximit\xE9 de la Place Romaine et du Mus\xE9e Public National de Cherchell.",
      "\u064A\u0642\u0639 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0641\u064A \u0634\u0627\u0631\u0639 \u0639\u0628\u062F \u0627\u0644\u062D\u0642 \u0646\u0648\u0641\u064A \u0628\u0648\u0633\u0637 \u0645\u062F\u064A\u0646\u0629 \u0634\u0631\u0634\u0627\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A (\u0648\u0644\u0627\u064A\u0629 \u062A\u064A\u0628\u0627\u0632\u0629\u060C \u0627\u0644\u062C\u0632\u0627\u0626\u0631)\u060C \u0628\u0627\u0644\u0642\u0631\u0628 \u0645\u0646 \u0627\u0644\u0633\u0627\u062D\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0648\u0627\u0644\u0645\u062A\u062D\u0641 \u0627\u0644\u0639\u0645\u0648\u0645\u064A \u0627\u0644\u0648\u0637\u0646\u064A \u0644\u0634\u0631\u0634\u0627\u0644.",
      1
    );
    await insertFaq.run(
      "Booking",
      "How are reservations confirmed and paid?",
      "Comment s\u2019effectuent la confirmation et le r\xE8glement d\u2019une r\xE9servation ?",
      "\u0643\u064A\u0641 \u064A\u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062D\u062C\u0632 \u0648\u0627\u0644\u062F\u0641\u0639\u061F",
      "Every online request is checked against live room inventory and receives a CS-* reference number. Settlement takes place on arrival at reception unless otherwise arranged.",
      "Chaque demande en ligne est v\xE9rifi\xE9e selon la disponibilit\xE9 r\xE9elle des chambres et re\xE7oit une r\xE9f\xE9rence CS-*. Le r\xE8glement s\u2019effectue \xE0 la r\xE9ception lors de l\u2019arriv\xE9e, sauf accord sp\xE9cifique.",
      "\u064A\u064F\u062A\u062D\u0642\u0642 \u0645\u0646 \u0643\u0644 \u0637\u0644\u0628 \u062D\u062C\u0632 \u0639\u0628\u0631 \u0627\u0644\u0645\u0648\u0642\u0639 \u0648\u0641\u0642 \u0627\u0644\u062A\u0648\u0641\u0631 \u0627\u0644\u0641\u0639\u0644\u064A \u0644\u0644\u063A\u0631\u0641 \u0648\u064A\u0635\u062F\u0631 \u0644\u0647 \u0631\u0642\u0645 \u0645\u0631\u062C\u0639\u064A CS-*. \u064A\u062A\u0645 \u0627\u0644\u0633\u062F\u0627\u062F \u0641\u064A \u0645\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0639\u0646\u062F \u0627\u0644\u0648\u0635\u0648\u0644 \u0645\u0627 \u0644\u0645 \u064A\u064F\u062A\u0641\u0642 \u0639\u0644\u0649 \u062E\u0644\u0627\u0641 \u0630\u0644\u0643.",
      2
    );
    await insertFaq.run(
      "Heritage",
      "When was H\xF4tel C\xE9sar\xE9e renovated?",
      "Quand l\u2019H\xF4tel C\xE9sar\xE9e a-t-il \xE9t\xE9 r\xE9nov\xE9 ?",
      "\u0645\u062A\u0649 \u062A\u0645 \u062A\u062C\u062F\u064A\u062F \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A\u061F",
      "Carrying an architectural legacy dating back to circa 1910, H\xF4tel C\xE9sar\xE9e underwent a comprehensive restoration preserving its historic facade and reopened in September 2024.",
      "Portant une m\xE9moire architecturale remontant au d\xE9but du XXe si\xE8cle (vers 1910), l\u2019H\xF4tel C\xE9sar\xE9e a b\xE9n\xE9fici\xE9 d\u2019une r\xE9habilitation compl\xE8te pr\xE9servant sa fa\xE7ade historique et a rouvert ses portes en septembre 2024.",
      "\u064A\u062D\u0645\u0644 \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u0625\u0631\u062B\u0627\u064B \u0645\u0639\u0645\u0627\u0631\u064A\u0627\u064B \u064A\u0639\u0648\u062F \u0625\u0644\u0649 \u0645\u0637\u0644\u0639 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0639\u0634\u0631\u064A\u0646 (\u062D\u0648\u0627\u0644\u064A 1910)\u060C \u0648\u0642\u062F \u062E\u0636\u0639 \u0644\u062A\u0631\u0645\u064A\u0645 \u0634\u0627\u0645\u0644 \u062D\u0627\u0641\u0638 \u0639\u0644\u0649 \u0648\u0627\u062C\u0647\u062A\u0647 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0648\u0623\u0639\u064A\u062F \u0627\u0641\u062A\u062A\u0627\u062D\u0647 \u0641\u064A \u0633\u0628\u062A\u0645\u0628\u0631 2024.",
      3
    );
    await insertFaq.run(
      "Events",
      "Can we host business meetings or private receptions at the hotel?",
      "Peut-on organiser une r\xE9union ou une r\xE9ception \xE0 l\u2019H\xF4tel C\xE9sar\xE9e ?",
      "\u0647\u0644 \u064A\u0645\u0643\u0646 \u062A\u0646\u0638\u064A\u0645 \u0627\u062C\u062A\u0645\u0627\u0639\u0627\u062A \u0623\u0648 \u062D\u0641\u0644\u0627\u062A \u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0641\u064A \u0627\u0644\u0641\u0646\u062F\u0642\u061F",
      "Yes. You may submit an event inquiry through our dedicated Events page specifying your date, estimated attendance, and setup preferences so hotel management can prepare a tailored proposal.",
      "Oui. Vous pouvez transmettre une demande d\xE9di\xE9e depuis notre page \xC9v\xE9nements en pr\xE9cisant la date souhait\xE9e, le nombre estim\xE9 de participants et la configuration afin que la direction \xE9tablisse une proposition sur mesure.",
      "\u0646\u0639\u0645\u060C \u064A\u0645\u0643\u0646\u0643\u0645 \u0625\u0631\u0633\u0627\u0644 \u0637\u0644\u0628 \u0639\u0628\u0631 \u0635\u0641\u062D\u0629 \u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0627\u062A \u0627\u0644\u0645\u062E\u0635\u0635\u0629 \u0645\u0639 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0648\u0627\u0644\u0639\u062F\u062F \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A \u0648\u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0644\u062A\u062A\u0648\u0627\u0635\u0644 \u0645\u0639\u0643\u0645 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0641\u0646\u062F\u0642 \u0628\u0639\u0631\u0636 \u0645\u062E\u0635\u0635.",
      4
    );
  }
  const promoRow = await db.prepare(`SELECT COUNT(*) as c FROM promotions`).get();
  if (Number(promoRow?.c || 0) === 0) {
    const today = getAlgiersToday();
    await db.prepare(
      `INSERT INTO promotions (
          title_en, title_fr, title_ar, code,
          description_en, description_fr, description_ar,
          image_url, discount_type, discount_value,
          start_date, end_date, applicable_rooms_json, booking_conditions,
          min_nights, is_active, show_on_website
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'percentage', 10, ?, ?, '[]', ?, 2, 1, 1)`
    ).run(
      "Cherchell Cultural Stay \u2014 2+ Nights",
      "Escapade Culturelle \xE0 Cherchell \u2014 2 Nuits & Plus",
      "\u0625\u0642\u0627\u0645\u0629 \u062B\u0642\u0627\u0641\u064A\u0629 \u0641\u064A \u0634\u0631\u0634\u0627\u0644 \u2014 \u0644\u064A\u0644\u062A\u0627\u0646 \u0641\u0623\u0643\u062B\u0631",
      "CESAREE10",
      "Enjoy a 10% direct privilege on stays of two nights or more when reserving directly on the H\xF4tel C\xE9sar\xE9e platform (editable by hotel management).",
      "B\xE9n\xE9ficiez de 10 % de remise privil\xE8ge pour tout s\xE9jour de deux nuits minimum r\xE9serv\xE9 en direct sur le site officiel (offre configurable par la direction).",
      "\u0627\u0633\u062A\u0641\u062F \u0645\u0646 \u062E\u0635\u0645 \u0645\u0628\u0627\u0634\u0631 \u0628\u0646\u0633\u0628\u0629 10\u066A \u0644\u0644\u0625\u0642\u0627\u0645\u0627\u062A \u0644\u0645\u062F\u0629 \u0644\u064A\u0644\u062A\u064A\u0646 \u0641\u0623\u0643\u062B\u0631 \u0639\u0646\u062F \u0627\u0644\u062D\u062C\u0632 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0639\u0628\u0631 \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0631\u0633\u0645\u064A (\u0639\u0631\u0636 \u0642\u0627\u0628\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629).",
      "/images/balcony-lighthouse-view.jpg",
      addDays(today, -7),
      addDays(today, 365),
      "S\xE9jour minimum 2 nuits \xB7 Offre modifiable depuis l\u2019administration PMS"
    );
  }
}

// src/lib/weather.ts
var CHERCHELL_COORDS = {
  latitude: 36.6064,
  longitude: 2.1876,
  elevation: 28
};
function classifySkyCondition(code) {
  if (code === 0 || code === 1) return "clear";
  if (code === 2) return "partly_cloudy";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 95) return "storm";
  return "rain";
}
function classifySeaCondition(waveM) {
  if (waveM === null) return "unknown";
  if (waveM < 0.4) return "calm";
  if (waveM < 1) return "gentle";
  if (waveM < 2) return "moderate";
  return "rough";
}

// server/weather.ts
var WEATHER_CACHE_TTL_MS = 10 * 60 * 1e3;
var WEATHER_FORCE_REFRESH_COOLDOWN_MS = 30 * 1e3;
var cachedWeather = null;
function finiteNumberOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function firstFiniteNumberOrNull(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  return finiteNumberOrNull(value[0]);
}
function getCachedCherchellWeather() {
  return cachedWeather?.data ?? null;
}
async function fetchCherchellWeather(forceRefresh = false) {
  const now = Date.now();
  const minTtl = forceRefresh ? WEATHER_FORCE_REFRESH_COOLDOWN_MS : WEATHER_CACHE_TTL_MS;
  if (cachedWeather && now - cachedWeather.fetchedAt < minTtl) {
    return cachedWeather.data;
  }
  const { latitude, longitude, elevation } = CHERCHELL_COORDS;
  const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
  forecastUrl.searchParams.set("latitude", String(latitude));
  forecastUrl.searchParams.set("longitude", String(longitude));
  forecastUrl.searchParams.set("elevation", String(elevation));
  forecastUrl.searchParams.set(
    "current",
    "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day"
  );
  forecastUrl.searchParams.set("daily", "temperature_2m_max,temperature_2m_min");
  forecastUrl.searchParams.set("forecast_days", "1");
  forecastUrl.searchParams.set("timezone", "Africa/Algiers");
  const marineUrl = new URL("https://marine-api.open-meteo.com/v1/marine");
  marineUrl.searchParams.set("latitude", String(latitude));
  marineUrl.searchParams.set("longitude", String(longitude));
  marineUrl.searchParams.set("current", "wave_height,sea_surface_temperature");
  marineUrl.searchParams.set("timezone", "Africa/Algiers");
  const [forecastRes, marineRes] = await Promise.all([
    fetch(forecastUrl, { signal: AbortSignal.timeout(5e3) }),
    fetch(marineUrl, { signal: AbortSignal.timeout(5e3) }).catch(() => null)
  ]);
  if (!forecastRes.ok) {
    throw new Error(`Weather upstream returned ${forecastRes.status}`);
  }
  const forecastJson = await forecastRes.json();
  const tempC = finiteNumberOrNull(forecastJson.current?.temperature_2m);
  if (tempC === null) {
    throw new Error("Invalid temperature payload from weather upstream");
  }
  const weatherCode = finiteNumberOrNull(forecastJson.current?.weather_code) ?? 0;
  let waveHeightM = null;
  let seaTemperatureC = null;
  if (marineRes && marineRes.ok) {
    const marineJson = await marineRes.json();
    waveHeightM = finiteNumberOrNull(marineJson.current?.wave_height);
    seaTemperatureC = finiteNumberOrNull(marineJson.current?.sea_surface_temperature);
  }
  const data = {
    location: "Cherchell, Alg\xE9rie",
    temperatureC: tempC,
    apparentTemperatureC: finiteNumberOrNull(forecastJson.current?.apparent_temperature),
    humidityPct: finiteNumberOrNull(forecastJson.current?.relative_humidity_2m),
    tempMaxC: firstFiniteNumberOrNull(forecastJson.daily?.temperature_2m_max),
    tempMinC: firstFiniteNumberOrNull(forecastJson.daily?.temperature_2m_min),
    weatherCode,
    isDay: forecastJson.current?.is_day === 1,
    windKmh: finiteNumberOrNull(forecastJson.current?.wind_speed_10m),
    waveHeightM,
    seaTemperatureC,
    skyCondition: classifySkyCondition(weatherCode),
    seaCondition: classifySeaCondition(waveHeightM),
    observedAt: typeof forecastJson.current?.time === "string" ? forecastJson.current.time : (/* @__PURE__ */ new Date()).toISOString()
  };
  cachedWeather = { data, fetchedAt: now };
  return data;
}

// server/asyncRouter.ts
import express from "express";
function wrapHandler(fn) {
  if (fn.length === 4) return fn;
  return function asyncWrapped(req, res, next) {
    try {
      const ret = fn(req, res, next);
      if (ret && typeof ret.then === "function") {
        ret.catch(next);
      }
    } catch (err) {
      next(err);
    }
  };
}
function createAsyncRouter() {
  const router = express.Router();
  const methods = ["get", "post", "put", "patch", "delete", "all", "use"];
  for (const method of methods) {
    const original = router[method].bind(router);
    router[method] = (...args) => {
      const wrapped = args.map(
        (arg) => typeof arg === "function" ? wrapHandler(arg) : arg
      );
      return original(...wrapped);
    };
  }
  return router;
}

// server/bookingService.ts
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function normalizePhoneDigits(phone) {
  return String(phone || "").replace(/\D+/g, "");
}
function isValidIsoDate(value) {
  if (!ISO_DATE_RE.test(value)) return false;
  const d = /* @__PURE__ */ new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function hydrateRow(row, currency) {
  let addons = [];
  try {
    const parsed = JSON.parse(row.addons_json || "[]");
    if (Array.isArray(parsed)) addons = parsed.map(String);
  } catch {
    addons = [];
  }
  return {
    id: Number(row.id),
    reference: String(row.reference),
    roomSlug: String(row.room_type_slug),
    roomName: {
      en: String(row.name_en || row.room_type_slug),
      fr: String(row.name_fr || row.name_en || row.room_type_slug),
      ar: String(row.name_ar || row.name_en || row.room_type_slug)
    },
    roomNumber: row.room_number ? String(row.room_number) : null,
    checkIn: String(row.check_in),
    checkOut: String(row.check_out),
    nights: Number(row.nights),
    adults: Number(row.adults),
    children: Number(row.children),
    addons,
    promoCode: String(row.promo_code || ""),
    guestName: String(row.guest_name),
    guestEmail: String(row.guest_email),
    guestPhone: String(row.guest_phone),
    paymentPreference: row.payment_preference === "online_upcoming" ? "online_upcoming" : "on_site",
    specialRequests: String(row.special_requests || ""),
    roomSubtotal: Number(row.room_subtotal || 0),
    addonsSubtotal: Number(row.addons_subtotal || 0),
    discountAmount: Number(row.discount_amount || 0),
    taxAmount: Number(row.tax_amount || 0),
    totalAmount: Number(row.total_amount || 0),
    paidAmount: Number(row.paid_amount || 0),
    currency,
    rateConfirmed: Boolean(row.rate_confirmed),
    status: String(row.status),
    paymentStatus: String(row.payment_status || "Unpaid"),
    source: String(row.source || "Website"),
    locale: row.locale === "ar" || row.locale === "en" ? row.locale : "fr",
    createdAt: String(row.created_at)
  };
}
async function submitBookingRequest(input) {
  const db = getDb();
  const settings = await getHotelSettings();
  const currency = settings.currency || "DZD";
  if (settings.websiteIntegration.onlineBookingEnabled === false) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 403,
      error: "Les r\xE9servations en ligne sont momentan\xE9ment suspendues. Veuillez contacter la r\xE9ception de l\u2019H\xF4tel C\xE9sar\xE9e."
    };
  }
  const roomSlug = String(input.roomSlug || "").trim();
  const checkIn = String(input.checkIn || "").trim();
  const checkOut = String(input.checkOut || "").trim();
  const adults = Math.floor(Number(input.adults ?? 2));
  const children = Math.floor(Number(input.children ?? 0));
  const cleanName = String(input.guestName || "").trim().slice(0, 120);
  const cleanEmail = String(input.guestEmail || "").trim().toLowerCase().slice(0, 160);
  const cleanPhone = String(input.guestPhone || "").trim().slice(0, 40);
  const cleanRequests = String(input.specialRequests || "").trim().slice(0, 800);
  const addons = Array.isArray(input.addons) ? input.addons.map((a) => String(a).trim()).filter(Boolean) : [];
  const promoCode = String(input.promoCode || "").trim().slice(0, 40);
  const idempotencyKey = String(input.idempotencyKey || "").trim().slice(0, 128);
  const paymentPreference = input.paymentPreference === "online_upcoming" ? "online_upcoming" : "on_site";
  const locale = input.locale === "ar" || input.locale === "en" ? input.locale : "fr";
  const selectFullSql = `
    SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
           rt.name_en, rt.name_fr, rt.name_ar, rt.rate_confirmed, rm.room_number
    FROM reservations r
    JOIN guests g ON g.id = r.guest_id
    JOIN room_types rt ON rt.slug = r.room_type_slug
    LEFT JOIN rooms rm ON rm.id = r.room_id
  `;
  if (idempotencyKey) {
    const existing = await db.prepare(`${selectFullSql} WHERE r.idempotency_key = ? LIMIT 1`).get(idempotencyKey);
    if (existing) {
      return {
        ok: true,
        persisted: true,
        deduplicated: true,
        httpStatus: 200,
        reservation: hydrateRow(existing, currency)
      };
    }
  }
  if (!roomSlug || !isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: "Veuillez s\xE9lectionner une chambre et des dates de s\xE9jour valides (AAAA-MM-JJ)."
    };
  }
  const today = getAlgiersToday();
  if (checkIn < today) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: `La date d\u2019arriv\xE9e ne peut pas \xEAtre ant\xE9rieure \xE0 aujourd\u2019hui (${today}).`
    };
  }
  if (checkOut <= checkIn) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: "La date de d\xE9part doit \xEAtre post\xE9rieure \xE0 la date d\u2019arriv\xE9e."
    };
  }
  if (!Number.isFinite(adults) || adults < 1 || !Number.isFinite(children) || children < 0) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: "Au moins un adulte est requis."
    };
  }
  if (!cleanName || cleanName.length < 2 || !EMAIL_RE.test(cleanEmail) || normalizePhoneDigits(cleanPhone).length < 7) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: "Nom complet, adresse e-mail valide et num\xE9ro de t\xE9l\xE9phone sont requis."
    };
  }
  const roomType = await db.prepare(`SELECT * FROM room_types WHERE slug = ? AND is_active = 1`).get(roomSlug);
  if (!roomType) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 404,
      error: "Cat\xE9gorie de chambre introuvable ou temporairement indisponible."
    };
  }
  if (adults + children > Number(roomType.max_guests)) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: `${roomType.name_fr} accueille jusqu\u2019\xE0 ${roomType.max_guests} personnes.`
    };
  }
  const recentDup = await db.prepare(
    `${selectFullSql}
       WHERE LOWER(g.email) = ?
         AND r.room_type_slug = ?
         AND r.check_in = ?
         AND r.check_out = ?
         AND r.adults = ?
         AND r.children = ?
         AND r.status = 'Pending'
         AND r.created_at >= datetime('now', '-10 minutes')
       ORDER BY r.id DESC
       LIMIT 1`
  ).get(cleanEmail, roomType.slug, checkIn, checkOut, adults, children);
  if (recentDup) {
    return {
      ok: true,
      persisted: true,
      deduplicated: true,
      httpStatus: 200,
      reservation: hydrateRow(recentDup, currency)
    };
  }
  const quote = await calculateStayQuote({
    roomSlug: roomType.slug,
    checkIn,
    checkOut,
    addonCodes: addons,
    promoCode
  });
  if (quote.validationError) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: quote.validationError
    };
  }
  if (promoCode && quote.promoStatus !== "applied") {
    return {
      ok: false,
      persisted: false,
      httpStatus: 409,
      error: quote.promoMessage || `Le code promotionnel "${promoCode}" n\u2019est pas applicable.`
    };
  }
  if (quote.availableCount <= 0) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 409,
      error: `Aucune chambre disponible pour ${roomType.name_fr} du ${checkIn} au ${checkOut}.`
    };
  }
  const initialStatus = settings.websiteIntegration.autoConfirmWebsiteBookings ? "Confirmed" : "Pending";
  const source = input.source || "Website";
  try {
    const txResult = await db.transaction(async (tx) => {
      let guest = await tx.prepare(
        `SELECT id FROM guests WHERE LOWER(email) = ? OR (phone = ? AND phone != '') LIMIT 1`
      ).get(cleanEmail, cleanPhone);
      if (!guest) {
        const info = await tx.prepare(
          `INSERT INTO guests (full_name, email, phone, special_requests) VALUES (?, ?, ?, ?)`
        ).run(cleanName, cleanEmail, cleanPhone, cleanRequests);
        guest = { id: Number(info.lastInsertRowid) };
      } else {
        await tx.prepare(
          `UPDATE guests SET full_name = ?, email = ?, phone = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(cleanName, cleanEmail, cleanPhone, guest.id);
      }
      const freeRooms = await findAvailableRooms(roomType.slug, checkIn, checkOut, void 0, tx);
      if (freeRooms.length === 0) {
        return {
          earlyReturn: {
            ok: false,
            persisted: false,
            httpStatus: 409,
            error: `Plus aucune chambre libre dans la cat\xE9gorie ${roomType.name_fr} pour ces dates.`
          }
        };
      }
      const assignedRoom = freeRooms[0];
      const reference = await generateReservationReference(tx);
      const insertInfo = await tx.prepare(
        `INSERT INTO reservations (
            reference, guest_id, room_type_slug, room_id, check_in, check_out, nights,
            adults, children, addons_json, promo_code, discount_amount,
            room_subtotal, addons_subtotal, tax_amount, extra_charges,
            total_amount, paid_amount, payment_status, payment_preference, status, source,
            locale, special_requests, idempotency_key
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 'Unpaid', ?, ?, ?, ?, ?, ?)`
      ).run(
        reference,
        guest.id,
        roomType.slug,
        assignedRoom.id,
        checkIn,
        checkOut,
        quote.nights,
        adults,
        children,
        JSON.stringify(addons),
        quote.appliedPromo?.code ?? "",
        quote.discountAmount,
        quote.roomSubtotal,
        quote.addonsSubtotal,
        quote.taxAmount,
        quote.totalAmount,
        paymentPreference,
        initialStatus,
        source,
        locale,
        cleanRequests,
        idempotencyKey
      );
      const insertedId = Number(insertInfo.lastInsertRowid);
      const fullRow = await tx.prepare(`${selectFullSql} WHERE r.id = ? LIMIT 1`).get(insertedId);
      if (!fullRow) {
        throw new Error("RESERVATION_VERIFICATION_FAILED");
      }
      return { fullRow };
    });
    if ("earlyReturn" in txResult && txResult.earlyReturn) {
      return txResult.earlyReturn;
    }
    const summary = hydrateRow(txResult.fullRow, currency);
    await createNotification({
      type: "reservation",
      severity: "info",
      title: `Nouvelle r\xE9servation \xB7 ${summary.reference}`,
      message: `${cleanName} \u2014 ${roomType.name_fr} (${checkIn} au ${checkOut}, ${quote.nights} nuit(s)).`,
      linkModule: "reservations"
    });
    await logActivity({
      user: null,
      action: "WEBSITE_RESERVATION_CREATED",
      entityType: "reservation",
      entityId: String(summary.id),
      details: `${summary.reference} \xB7 ${roomType.name_fr} (${checkIn} -> ${checkOut}) \xB7 ${quote.totalAmount} ${currency}`,
      ip: input.ip
    });
    return {
      ok: true,
      persisted: true,
      httpStatus: 201,
      reservation: summary
    };
  } catch (err) {
    if (idempotencyKey && String(err?.message || "").toLowerCase().includes("unique")) {
      const raced = await db.prepare(`${selectFullSql} WHERE r.idempotency_key = ? LIMIT 1`).get(idempotencyKey);
      if (raced) {
        return {
          ok: true,
          persisted: true,
          deduplicated: true,
          httpStatus: 200,
          reservation: hydrateRow(raced, currency)
        };
      }
    }
    console.error("[cesaree-booking] transaction failed:", err);
    return {
      ok: false,
      persisted: false,
      httpStatus: 500,
      error: "Impossible d\u2019enregistrer votre demande actuellement. Veuillez r\xE9essayer."
    };
  }
}
async function verifyAndGetBookingStatus(input) {
  const db = getDb();
  const settings = await getHotelSettings();
  const ref = String(input.reference || "").trim().toUpperCase();
  const contact = String(input.verificationContact || "").trim();
  if (!ref) {
    return { ok: false, error: "R\xE9f\xE9rence de r\xE9servation requise." };
  }
  const row = await db.prepare(
    `SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
              rt.name_en, rt.name_fr, rt.name_ar, rt.rate_confirmed, rm.room_number
       FROM reservations r
       JOIN guests g ON g.id = r.guest_id
       JOIN room_types rt ON rt.slug = r.room_type_slug
       LEFT JOIN rooms rm ON rm.id = r.room_id
       WHERE UPPER(r.reference) = ?
       LIMIT 1`
  ).get(ref);
  if (!row) {
    return { ok: false, error: "R\xE9f\xE9rence de r\xE9servation introuvable." };
  }
  if (input.requireContact) {
    const cleanContactEmail = contact.toLowerCase();
    const contactDigits = normalizePhoneDigits(contact);
    const storedEmail = String(row.guest_email || "").trim().toLowerCase();
    const storedDigits = normalizePhoneDigits(String(row.guest_phone || ""));
    const emailMatch = cleanContactEmail.length > 3 && cleanContactEmail === storedEmail;
    const phoneMatch = contactDigits.length >= 7 && storedDigits.length >= 7 && contactDigits.slice(-8) === storedDigits.slice(-8);
    if (!emailMatch && !phoneMatch) {
      return { ok: false, error: "La r\xE9f\xE9rence et les coordonn\xE9es ne correspondent pas." };
    }
  }
  return {
    ok: true,
    booking: hydrateRow(row, settings.currency || "DZD")
  };
}

// server/routes/public.ts
var publicRouter = createAsyncRouter();
function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
publicRouter.get("/bootstrap", async (req, res) => {
  const db = getDb();
  const isPreviewRequested = req.query.preview === "cms";
  const adminUser = isPreviewRequested ? await authenticateRequest(req) : null;
  const useDraft = Boolean(isPreviewRequested && adminUser);
  const settings = await getHotelSettings();
  const today = getAlgiersToday();
  const rawRoomTypes = await db.prepare(
    `SELECT rt.*,
        (SELECT COUNT(*) FROM rooms r WHERE r.room_type_slug = rt.slug AND r.is_blocked = 0 AND r.status NOT IN ('Out of Service', 'Maintenance')) as operational_rooms,
        (SELECT COUNT(*) FROM rooms r WHERE r.room_type_slug = rt.slug AND r.is_blocked = 0 AND r.status = 'Available') as available_now
       FROM room_types rt
       WHERE rt.is_active = 1
       ORDER BY rt.sort_order ASC, rt.base_price ASC`
  ).all();
  const rooms = rawRoomTypes.map((rt) => ({
    slug: String(rt.slug),
    editorialIndex: String(rt.editorial_index || "01"),
    category: rt.category || "double",
    name: { en: rt.name_en, fr: rt.name_fr, ar: rt.name_ar },
    subtitle: { en: rt.subtitle_en, fr: rt.subtitle_fr, ar: rt.subtitle_ar },
    summary: { en: rt.summary_en, fr: rt.summary_fr, ar: rt.summary_ar },
    description: { en: rt.description_en, fr: rt.description_fr, ar: rt.description_ar },
    viewType: { en: rt.view_en, fr: rt.view_fr, ar: rt.view_ar },
    basePrice: Number(rt.base_price || 0),
    weekendPrice: rt.weekend_price ? Number(rt.weekend_price) : null,
    minStay: Number(rt.min_stay || 1),
    maxStay: Number(rt.max_stay || 30),
    maxGuests: Number(rt.max_guests || 2),
    beds: {
      en: String(rt.beds_en || "1 Double Bed"),
      fr: String(rt.beds_fr || "1 Lit Double"),
      ar: String(rt.beds_ar || "\u0633\u0631\u064A\u0631 \u0645\u0632\u062F\u0648\u062C")
    },
    sizeSqm: Number(rt.size_sqm || 0),
    rateConfirmed: Boolean(rt.rate_confirmed),
    primaryPhotoId: String(rt.primary_photo_id || ""),
    imageUrl: String(rt.image_url || ""),
    galleryUrls: safeJsonParse(rt.gallery_json, []),
    highlights: safeJsonParse(rt.highlights_json, []),
    amenities: safeJsonParse(rt.amenities_json, []),
    operationalRooms: Number(rt.operational_rooms || 0),
    availableNow: Number(rt.available_now || 0)
  }));
  const [galleryRows, diningRows, eventRows, serviceRows, rawPromos, reviewRows, cmsRows, aiSettings, faqRows] = await Promise.all([
    db.prepare(`SELECT * FROM gallery_items WHERE is_visible = 1 ORDER BY sort_order ASC, created_at DESC`).all(),
    db.prepare(`SELECT * FROM dining_venues WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM event_spaces WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM hotel_services WHERE is_offered = 1 AND is_enabled = 1 ORDER BY id ASC`).all(),
    settings.websiteIntegration.showPromotionsOnWebsite === false ? Promise.resolve([]) : db.prepare(
      `SELECT * FROM promotions
               WHERE is_active = 1 AND show_on_website = 1
                 AND start_date <= ? AND end_date >= ?
               ORDER BY discount_value DESC, created_at DESC`
    ).all(today, today),
    settings.websiteIntegration.showTestimonialsOnWebsite === false ? Promise.resolve([]) : db.prepare(
      `SELECT id, guest_name as guestName, rating, title, comment, reply, created_at as createdAt
               FROM reviews
               WHERE status = 'Published'
               ORDER BY is_featured DESC, created_at DESC
               LIMIT 8`
    ).all(),
    db.prepare(`SELECT section_key, draft_json, published_json FROM cms_content`).all(),
    getAiSettings(),
    db.prepare(`SELECT * FROM ai_faqs WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`).all()
  ]);
  const gallery = galleryRows.map((p) => ({
    id: String(p.id),
    src: String(p.src),
    figureNumber: String(p.figure_number || "01"),
    category: String(p.category || "architecture"),
    aspect: p.aspect === "portrait" ? "portrait" : "landscape",
    alt: { en: p.alt_en, fr: p.alt_fr, ar: p.alt_ar },
    caption: { en: p.caption_en, fr: p.caption_fr, ar: p.caption_ar },
    locationNote: { en: p.location_en, fr: p.location_fr, ar: p.location_ar }
  }));
  const diningVenues = diningRows.map((d) => ({
    id: String(d.id),
    editorialIndex: String(d.editorial_index || "01"),
    venueType: d.venue_type === "cafe" ? "cafe" : "restaurant",
    name: { en: d.name_en, fr: d.name_fr, ar: d.name_ar },
    setting: { en: d.setting_en, fr: d.setting_fr, ar: d.setting_ar },
    description: { en: d.description_en, fr: d.description_fr, ar: d.description_ar },
    hours: { en: d.hours_en, fr: d.hours_fr, ar: d.hours_ar },
    hoursConfirmed: Boolean(d.hours_confirmed),
    menuNote: { en: d.menu_note_en, fr: d.menu_note_fr, ar: d.menu_note_ar },
    menuCategories: safeJsonParse(d.menu_categories_json, []),
    photoId: String(d.photo_id || ""),
    imageUrl: String(d.image_url || "")
  }));
  const eventSpaces = eventRows.map((ev) => ({
    id: String(ev.id),
    name: { en: ev.name_en, fr: ev.name_fr, ar: ev.name_ar },
    category: ev.category || "conference",
    description: { en: ev.description_en, fr: ev.description_fr, ar: ev.description_ar },
    setupOptions: safeJsonParse(ev.setup_options_json, []),
    capacityNote: { en: ev.capacity_note_en, fr: ev.capacity_note_fr, ar: ev.capacity_note_ar },
    capacityConfirmed: Boolean(ev.capacity_confirmed),
    imageUrl: String(ev.image_url || "")
  }));
  const services = serviceRows.map((s) => ({
    id: Number(s.id),
    code: String(s.code),
    name: { en: s.name_en, fr: s.name_fr, ar: s.name_ar },
    category: String(s.category),
    description: { en: s.description_en, fr: s.description_fr, ar: s.description_ar },
    price: Number(s.price || 0),
    billing: String(s.billing || "per_stay"),
    schedule: String(s.schedule || "")
  }));
  const addons = services.filter((s) => s.price > 0);
  const promotions = rawPromos.map((p) => ({
    id: Number(p.id),
    title: { en: p.title_en, fr: p.title_fr, ar: p.title_ar },
    code: String(p.code || "").trim().toUpperCase(),
    description: { en: p.description_en, fr: p.description_fr, ar: p.description_ar },
    imageUrl: String(p.image_url || ""),
    discountType: p.discount_type === "fixed" ? "fixed" : "percentage",
    discountValue: Number(p.discount_value || 0),
    startDate: String(p.start_date),
    endDate: String(p.end_date),
    applicableRooms: safeJsonParse(p.applicable_rooms_json, []),
    bookingConditions: String(p.booking_conditions || ""),
    minNights: Math.max(1, Number(p.min_nights || 1))
  })).filter((p) => !isPlaceholderOrTestPromoCode(p.code) && p.discountValue > 0);
  const cms = {};
  for (const row of cmsRows) {
    cms[row.section_key] = safeJsonParse(useDraft ? row.draft_json : row.published_json, {});
  }
  const faqs = faqRows.map((f) => ({
    id: Number(f.id),
    category: String(f.category || "G\xE9n\xE9ral"),
    question: { en: f.question_en, fr: f.question_fr, ar: f.question_ar },
    answer: { en: f.answer_en, fr: f.answer_fr, ar: f.answer_ar }
  }));
  res.json({
    previewMode: useDraft,
    settings,
    rooms,
    gallery,
    diningVenues,
    eventSpaces,
    services,
    addons,
    promotions,
    testimonials: reviewRows,
    cms,
    aiConfig: buildPublicAiConfig(aiSettings),
    faqs
  });
});
publicRouter.post("/quote", async (req, res) => {
  const { roomSlug, checkIn, checkOut, addons, promoCode } = req.body ?? {};
  if (!roomSlug || !checkIn || !checkOut) {
    res.status(400).json({ error: "roomSlug, checkIn et checkOut sont requis." });
    return;
  }
  const quote = await calculateStayQuote({
    roomSlug: String(roomSlug),
    checkIn: String(checkIn),
    checkOut: String(checkOut),
    addonCodes: Array.isArray(addons) ? addons.map(String) : [],
    promoCode: promoCode ? String(promoCode) : ""
  });
  res.json(quote);
});
publicRouter.post("/reservations", async (req, res) => {
  const result = await submitBookingRequest({
    ...req.body ?? {},
    source: "Website",
    ip: req.ip
  });
  if (!result.ok || !result.reservation) {
    res.status(result.httpStatus).json({ error: result.error });
    return;
  }
  res.status(result.deduplicated ? 200 : 201).json(result.reservation);
});
publicRouter.post("/reservations/status", async (req, res) => {
  const { reference, verificationContact } = req.body ?? {};
  const result = await verifyAndGetBookingStatus({
    reference: String(reference || ""),
    verificationContact: String(verificationContact || ""),
    requireContact: Boolean(verificationContact)
  });
  if (!result.ok || !result.booking) {
    res.status(404).json({ error: result.error });
    return;
  }
  res.json({ ok: true, booking: result.booking });
});
publicRouter.post("/reservations/:reference/modify", async (req, res) => {
  const db = getDb();
  const ref = String(req.params.reference || "").trim().toUpperCase();
  const contact = String(req.body?.verificationContact || "").trim();
  const newCheckIn = String(req.body?.checkIn || "").trim();
  const newCheckOut = String(req.body?.checkOut || "").trim();
  const newSpecialRequests = typeof req.body?.specialRequests === "string" ? req.body.specialRequests.trim().slice(0, 800) : void 0;
  const verify = await verifyAndGetBookingStatus({
    reference: ref,
    verificationContact: contact,
    requireContact: Boolean(contact)
  });
  if (!verify.ok || !verify.booking) {
    res.status(404).json({ error: verify.error || "R\xE9servation introuvable." });
    return;
  }
  const booking = verify.booking;
  if (booking.status === "Checked In" || booking.status === "Checked Out" || booking.status === "Cancelled") {
    res.status(400).json({
      error: "Cette r\xE9servation ne peut plus \xEAtre modifi\xE9e en ligne. Veuillez contacter la r\xE9ception."
    });
    return;
  }
  const targetCheckIn = newCheckIn || booking.checkIn;
  const targetCheckOut = newCheckOut || booking.checkOut;
  const today = getAlgiersToday();
  if (!isValidIsoDate(targetCheckIn) || !isValidIsoDate(targetCheckOut) || targetCheckIn < today || targetCheckOut <= targetCheckIn) {
    res.status(400).json({ error: "Nouvelles dates de s\xE9jour invalides." });
    return;
  }
  const quote = await calculateStayQuote({
    roomSlug: booking.roomSlug,
    checkIn: targetCheckIn,
    checkOut: targetCheckOut,
    addonCodes: booking.addons,
    promoCode: booking.promoCode,
    excludeReservationId: booking.id
  });
  if (quote.validationError || quote.availableCount <= 0) {
    res.status(409).json({
      error: quote.validationError || "Aucune chambre disponible pour ces nouvelles dates."
    });
    return;
  }
  const freeRooms = await findAvailableRooms(booking.roomSlug, targetCheckIn, targetCheckOut, booking.id);
  const nextRoomId = freeRooms[0]?.id ?? null;
  await db.prepare(
    `UPDATE reservations
       SET check_in = ?, check_out = ?, nights = ?, room_id = ?,
           room_subtotal = ?, addons_subtotal = ?, discount_amount = ?,
           tax_amount = ?, total_amount = ?,
           special_requests = COALESCE(?, special_requests),
           updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    targetCheckIn,
    targetCheckOut,
    quote.nights,
    nextRoomId,
    quote.roomSubtotal,
    quote.addonsSubtotal,
    quote.discountAmount,
    quote.taxAmount,
    quote.totalAmount,
    newSpecialRequests ?? null,
    booking.id
  );
  await createNotification({
    type: "reservation",
    severity: "info",
    title: `R\xE9servation modifi\xE9e \xB7 ${booking.reference}`,
    message: `${booking.guestName} a ajust\xE9 ses dates (${targetCheckIn} \u2192 ${targetCheckOut}).`,
    linkModule: "reservations"
  });
  await logActivity({
    user: null,
    action: "WEBSITE_RESERVATION_MODIFIED",
    entityType: "reservation",
    entityId: booking.id,
    details: `${booking.reference} modifi\xE9e (${targetCheckIn} -> ${targetCheckOut})`,
    ip: req.ip
  });
  const updated = await verifyAndGetBookingStatus({ reference: ref });
  res.json({ ok: true, booking: updated.booking });
});
publicRouter.post("/reservations/:reference/cancel", async (req, res) => {
  const db = getDb();
  const ref = String(req.params.reference || "").trim().toUpperCase();
  const contact = String(req.body?.verificationContact || "").trim();
  const verify = await verifyAndGetBookingStatus({
    reference: ref,
    verificationContact: contact,
    requireContact: Boolean(contact)
  });
  if (!verify.ok || !verify.booking) {
    res.status(404).json({ error: verify.error || "R\xE9servation introuvable." });
    return;
  }
  const booking = verify.booking;
  if (booking.status === "Checked In" || booking.status === "Checked Out") {
    res.status(400).json({
      error: "Impossible d\u2019annuler un s\xE9jour en cours ou termin\xE9. Veuillez contacter la r\xE9ception."
    });
    return;
  }
  await db.prepare(
    `UPDATE reservations SET status = 'Cancelled', room_id = NULL, updated_at = datetime('now') WHERE id = ?`
  ).run(booking.id);
  await createNotification({
    type: "cancellation",
    severity: "warning",
    title: `R\xE9servation annul\xE9e \xB7 ${booking.reference}`,
    message: `${booking.guestName} a annul\xE9 la r\xE9servation ${booking.reference} en ligne.`,
    linkModule: "reservations"
  });
  await logActivity({
    user: null,
    action: "WEBSITE_RESERVATION_CANCELLED",
    entityType: "reservation",
    entityId: booking.id,
    details: `${booking.reference} annul\xE9e en ligne`,
    ip: req.ip
  });
  res.json({ ok: true, reference: booking.reference, status: "Cancelled" });
});
publicRouter.post("/inquiries", async (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const fullName = String(body.name ?? body.fullName ?? "").trim().slice(0, 120);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone ?? "").trim().slice(0, 40);
  const subject = String(body.subject ?? "").trim().slice(0, 160);
  const category = String(body.category ?? "general").trim().slice(0, 40);
  const message = String(body.message ?? "").trim().slice(0, 2e3);
  const locale = body.locale === "ar" || body.locale === "en" ? body.locale : "fr";
  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || message.length < 10) {
    res.status(400).json({ error: "Veuillez renseigner tous les champs requis (message de 10 caract\xE8res minimum)." });
    return;
  }
  const reference = `INQ-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const info = await db.prepare(
    `INSERT INTO inquiries (reference, full_name, email, phone, subject, category, message, locale, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'New')`
  ).run(reference, fullName, email, phone, subject, category, message, locale);
  await createNotification({
    type: "inquiry",
    severity: "info",
    title: `Nouveau message \xB7 ${fullName}`,
    message: `${subject || message.slice(0, 90)}`,
    linkModule: "inquiries"
  });
  await logActivity({
    user: null,
    action: "WEBSITE_INQUIRY_SUBMITTED",
    entityType: "inquiry",
    entityId: String(info.lastInsertRowid),
    details: `${reference} (${category}) de ${fullName}`,
    ip: req.ip
  });
  res.status(201).json({
    id: reference,
    numericId: Number(info.lastInsertRowid),
    name: fullName,
    email,
    phone,
    subject,
    category,
    message,
    locale,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
});
publicRouter.post("/event-inquiries", async (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const contactName = String(body.contactName ?? body.name ?? "").trim().slice(0, 120);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone ?? "").trim().slice(0, 40);
  const organization = String(body.organization ?? "").trim().slice(0, 140);
  const eventType = String(body.eventType ?? "Conf\xE9rence").trim().slice(0, 80);
  const spaceId = String(body.spaceId ?? "").trim().slice(0, 80);
  const eventDate = String(body.eventDate ?? "").trim().slice(0, 20);
  const estimatedGuests = Math.max(2, Math.min(500, Math.round(Number(body.estimatedGuests || 20))));
  const setupStyle = String(body.setupStyle ?? "").trim().slice(0, 80);
  const cateringNeeded = body.cateringNeeded ? 1 : 0;
  const details = String(body.details ?? "").trim().slice(0, 2e3);
  const locale = body.locale === "ar" || body.locale === "en" ? body.locale : "fr";
  if (contactName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || details.length < 10) {
    res.status(400).json({ error: "Veuillez compl\xE9ter votre nom, e-mail et les d\xE9tails de l\u2019\xE9v\xE9nement." });
    return;
  }
  const reference = `EVT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const info = await db.prepare(
    `INSERT INTO event_inquiries (
        reference, space_id, event_type, organization, contact_name, email, phone,
        event_date, estimated_guests, setup_style, catering_needed, details, locale, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')`
  ).run(
    reference,
    spaceId,
    eventType,
    organization,
    contactName,
    email,
    phone,
    eventDate,
    estimatedGuests,
    setupStyle,
    cateringNeeded,
    details,
    locale
  );
  await createNotification({
    type: "event",
    severity: "info",
    title: `Demande d\u2019\xE9v\xE9nement \xB7 ${reference}`,
    message: `${contactName}${organization ? ` (${organization})` : ""} \u2014 ${eventType}, ~${estimatedGuests} pers.`,
    linkModule: "events"
  });
  await logActivity({
    user: null,
    action: "EVENT_INQUIRY_SUBMITTED",
    entityType: "event_inquiry",
    entityId: String(info.lastInsertRowid),
    details: `${reference} \xB7 ${eventType} \xB7 ${estimatedGuests} participants`,
    ip: req.ip
  });
  res.status(201).json({
    ok: true,
    reference,
    id: Number(info.lastInsertRowid),
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
});
publicRouter.post("/reviews", async (req, res) => {
  const db = getDb();
  const {
    guestName,
    guestEmail = "",
    reservationReference = "",
    rating,
    title = "",
    comment
  } = req.body ?? {};
  const cleanName = String(guestName || "").trim().slice(0, 100);
  const cleanComment = String(comment || "").trim().slice(0, 1500);
  const numRating = Math.round(Number(rating));
  if (cleanName.length < 2 || cleanComment.length < 10 || !(numRating >= 1 && numRating <= 5)) {
    res.status(400).json({
      error: "Nom, note (1 \xE0 5) et commentaire (10 caract\xE8res minimum) sont requis."
    });
    return;
  }
  const info = await db.prepare(
    `INSERT INTO reviews (guest_name, guest_email, reservation_reference, rating, title, comment, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
  ).run(
    cleanName,
    String(guestEmail || "").trim().slice(0, 140),
    String(reservationReference || "").trim().toUpperCase().slice(0, 32),
    numRating,
    String(title || "").trim().slice(0, 120),
    cleanComment
  );
  await createNotification({
    type: "review",
    severity: "info",
    title: `Nouvel avis client (${numRating}\u2605)`,
    message: `${cleanName} a publi\xE9 un t\xE9moignage en attente de mod\xE9ration.`,
    linkModule: "reviews"
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

// server/routes/operations.ts
var operationsRouter = createAsyncRouter();
operationsRouter.post("/auth/login", async (req, res) => {
  const db = getDb();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!email || !password) {
    res.status(400).json({ error: "Adresse e-mail et mot de passe requis." });
    return;
  }
  const userRow = await db.prepare(`SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1`).get(email);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    await logActivity({
      user: null,
      action: "ADMIN_LOGIN_FAILED",
      entityType: "auth",
      details: `\xC9chec de connexion pour ${email}`,
      ip: req.ip
    });
    res.status(401).json({ error: "Identifiants invalides." });
    return;
  }
  if (!userRow.is_active) {
    res.status(403).json({ error: "Ce compte collaborateur est d\xE9sactiv\xE9." });
    return;
  }
  const { session } = await createSession(userRow.id, req, res);
  const authUser = buildAuthUser(userRow);
  await logActivity({
    user: authUser,
    action: "ADMIN_LOGIN_SUCCESS",
    entityType: "auth",
    entityId: authUser.id,
    details: `Connexion r\xE9ussie (${authUser.role})`,
    ip: req.ip
  });
  res.json({ ok: true, user: authUser, session });
});
operationsRouter.post("/auth/refresh", async (req, res) => {
  const result = await verifySessionRequest(req, res);
  if (!result.user) {
    res.status(401).json({ error: "Session expir\xE9e ou invalide.", code: "UNAUTHORIZED" });
    return;
  }
  res.json({ ok: true, user: result.user, session: result.session });
});
operationsRouter.post("/auth/logout", async (req, res) => {
  const result = await verifySessionRequest(req);
  await destroySession(req, res);
  if (result.user) {
    await logActivity({
      user: result.user,
      action: "ADMIN_LOGOUT",
      entityType: "auth",
      entityId: result.user.id,
      details: "D\xE9connexion du portail de gestion",
      ip: req.ip
    });
  }
  res.json({ ok: true });
});
operationsRouter.get("/auth/me", async (req, res) => {
  const result = await verifySessionRequest(req, res);
  if (!result.user) {
    res.status(401).json({ error: "Non authentifi\xE9.", code: "UNAUTHORIZED" });
    return;
  }
  res.json({ user: result.user, session: result.session });
});
operationsRouter.get("/ping", requireAuth, (_req, res) => {
  res.json({ ok: true, time: (/* @__PURE__ */ new Date()).toISOString() });
});
operationsRouter.get("/dashboard", requirePermission("dashboard.view"), async (_req, res) => {
  const db = getDb();
  const today = getAlgiersToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  const settings = await getHotelSettings();
  const [
    roomStats,
    arrivalsToday,
    departuresToday,
    inHouse,
    pendingReservations,
    recentReservations,
    revenueMonthRow,
    openEventsRow,
    openInquiriesRow,
    dirtyRoomsRow,
    unconfirmedRoomsRow,
    unconfirmedDiningRow,
    unconfirmedEventsRow,
    unreadNotifs
  ] = await Promise.all([
    db.prepare(
      `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN is_blocked = 0 AND status NOT IN ('Out of Service', 'Maintenance') THEN 1 ELSE 0 END) as operational,
          SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END) as occupied,
          SUM(CASE WHEN status = 'Available' AND is_blocked = 0 THEN 1 ELSE 0 END) as available,
          SUM(CASE WHEN is_blocked = 1 OR status IN ('Maintenance', 'Out of Service') THEN 1 ELSE 0 END) as maintenance
         FROM rooms`
    ).get(),
    db.prepare(
      `SELECT r.id, r.reference, r.check_in, r.check_out, r.status, r.total_amount, r.adults, r.children,
                g.full_name as guest_name, g.phone as guest_phone, rt.name_fr as room_type_name, rm.room_number
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         JOIN room_types rt ON rt.slug = r.room_type_slug
         LEFT JOIN rooms rm ON rm.id = r.room_id
         WHERE r.check_in = ? AND r.status IN ('Pending', 'Confirmed')
         ORDER BY r.created_at DESC`
    ).all(today),
    db.prepare(
      `SELECT r.id, r.reference, r.check_in, r.check_out, r.status, r.total_amount, r.paid_amount,
                g.full_name as guest_name, rt.name_fr as room_type_name, rm.room_number
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         JOIN room_types rt ON rt.slug = r.room_type_slug
         LEFT JOIN rooms rm ON rm.id = r.room_id
         WHERE r.check_out = ? AND r.status = 'Checked In'
         ORDER BY rm.room_number ASC`
    ).all(today),
    db.prepare(
      `SELECT COUNT(*) as c FROM reservations WHERE status = 'Checked In'`
    ).get(),
    db.prepare(
      `SELECT COUNT(*) as c FROM reservations WHERE status = 'Pending'`
    ).get(),
    db.prepare(
      `SELECT r.id, r.reference, r.check_in, r.check_out, r.nights, r.status, r.payment_status, r.total_amount, r.source, r.created_at,
                g.full_name as guest_name, rt.name_fr as room_type_name, rm.room_number
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         JOIN room_types rt ON rt.slug = r.room_type_slug
         LEFT JOIN rooms rm ON rm.id = r.room_id
         ORDER BY r.created_at DESC
         LIMIT 8`
    ).all(),
    db.prepare(
      `SELECT
          COALESCE(SUM(CASE WHEN type != 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as collected,
          COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as refunded
         FROM payments
         WHERE date(created_at) >= ?`
    ).get(monthStart),
    db.prepare(`SELECT COUNT(*) as c FROM event_inquiries WHERE status = 'New'`).get(),
    db.prepare(`SELECT COUNT(*) as c FROM inquiries WHERE status = 'New'`).get(),
    db.prepare(`SELECT COUNT(*) as c FROM rooms WHERE housekeeping_status IN ('Dirty', 'Inspecting')`).get(),
    db.prepare(`SELECT COUNT(*) as c FROM room_types WHERE is_active = 1 AND rate_confirmed = 0`).get(),
    db.prepare(`SELECT COUNT(*) as c FROM dining_venues WHERE is_active = 1 AND hours_confirmed = 0`).get(),
    db.prepare(`SELECT COUNT(*) as c FROM event_spaces WHERE is_active = 1 AND capacity_confirmed = 0`).get(),
    db.prepare(`SELECT * FROM notifications WHERE is_read = 0 ORDER BY created_at DESC LIMIT 8`).all()
  ]);
  const operationalRooms = Number(roomStats?.operational || 0);
  const occupiedRooms = Number(roomStats?.occupied || 0);
  const occupancyPercent = operationalRooms > 0 ? Math.round(occupiedRooms / operationalRooms * 100) : 0;
  const forecast = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    const row = await db.prepare(
      `SELECT COUNT(*) as c FROM reservations
         WHERE status IN ('Pending', 'Confirmed', 'Checked In')
           AND check_in <= ? AND check_out > ?`
    ).get(d, d);
    const booked = Number(row?.c || 0);
    forecast.push({
      date: d,
      booked,
      occupancyPct: operationalRooms > 0 ? Math.min(100, Math.round(booked / operationalRooms * 100)) : 0
    });
  }
  res.json({
    today,
    currency: settings.currency,
    kpis: {
      totalRooms: Number(roomStats?.total || 0),
      operationalRooms,
      occupiedRooms,
      availableRooms: Number(roomStats?.available || 0),
      maintenanceRooms: Number(roomStats?.maintenance || 0),
      occupancyPercent,
      inHouseCount: Number(inHouse?.c || 0),
      pendingReservationsCount: Number(pendingReservations?.c || 0),
      arrivalsTodayCount: arrivalsToday.length,
      departuresTodayCount: departuresToday.length,
      monthlyNetRevenue: Math.max(0, Number(revenueMonthRow?.collected || 0) - Number(revenueMonthRow?.refunded || 0)),
      openEventsCount: Number(openEventsRow?.c || 0),
      openInquiriesCount: Number(openInquiriesRow?.c || 0),
      dirtyRoomsCount: Number(dirtyRoomsRow?.c || 0)
    },
    ownerApprovalStatus: {
      unconfirmedRoomRates: Number(unconfirmedRoomsRow?.c || 0),
      unconfirmedDiningHours: Number(unconfirmedDiningRow?.c || 0),
      unconfirmedEventCapacities: Number(unconfirmedEventsRow?.c || 0),
      missingOfficialEmail: !settings.email
    },
    arrivalsToday,
    departuresToday,
    recentReservations,
    forecast,
    unreadNotifications: unreadNotifs
  });
});
operationsRouter.get("/reservations", requirePermission("reservations.view"), async (req, res) => {
  const db = getDb();
  const status = String(req.query.status || "").trim();
  const search = String(req.query.search || "").trim();
  const params = [];
  let sql = `
    SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
           rt.name_fr as room_type_name, rt.name_en as room_type_name_en, rm.room_number
    FROM reservations r
    JOIN guests g ON g.id = r.guest_id
    JOIN room_types rt ON rt.slug = r.room_type_slug
    LEFT JOIN rooms rm ON rm.id = r.room_id
    WHERE 1=1
  `;
  if (status && status !== "All") {
    sql += ` AND r.status = ?`;
    params.push(status);
  }
  if (search) {
    const like = `%${search}%`;
    sql += ` AND (r.reference LIKE ? OR g.full_name LIKE ? OR g.email LIKE ? OR g.phone LIKE ?)`;
    params.push(like, like, like, like);
  }
  sql += ` ORDER BY r.created_at DESC LIMIT 200`;
  const rows = await db.prepare(sql).all(...params);
  res.json({ reservations: rows });
});
operationsRouter.get("/reservations/calendar", requirePermission("reservations.view"), async (req, res) => {
  const db = getDb();
  const today = getAlgiersToday();
  const start = String(req.query.start || today);
  const days = Math.min(31, Math.max(7, Number(req.query.days || 14)));
  const end = addDays(start, days);
  const [rooms, reservations, blocks] = await Promise.all([
    db.prepare(
      `SELECT r.*, rt.name_fr as room_type_name
         FROM rooms r
         JOIN room_types rt ON rt.slug = r.room_type_slug
         ORDER BY r.floor ASC, r.room_number ASC`
    ).all(),
    db.prepare(
      `SELECT res.id, res.reference, res.room_id, res.room_type_slug, res.check_in, res.check_out,
                res.status, res.adults, res.children, g.full_name as guest_name
         FROM reservations res
         JOIN guests g ON g.id = res.guest_id
         WHERE res.status IN ('Pending', 'Confirmed', 'Checked In')
           AND res.check_in < ? AND res.check_out > ?`
    ).all(end, start),
    db.prepare(
      `SELECT * FROM pricing_rules
         WHERE is_active = 1 AND rule_type = 'block'
           AND start_date < ? AND end_date > ?`
    ).all(end, start)
  ]);
  res.json({ start, end, days, rooms, reservations, blocks });
});
operationsRouter.get("/search", requirePermission("dashboard.view"), async (req, res) => {
  const db = getDb();
  const q = String(req.query.q || "").trim();
  if (q.length < 2) {
    res.json({ reservations: [], guests: [], rooms: [] });
    return;
  }
  const like = `%${q}%`;
  const [reservations, guests, rooms] = await Promise.all([
    db.prepare(
      `SELECT r.id, r.reference, r.status, r.check_in, r.check_out, g.full_name as guest_name
         FROM reservations r JOIN guests g ON g.id = r.guest_id
         WHERE r.reference LIKE ? OR g.full_name LIKE ?
         ORDER BY r.created_at DESC LIMIT 6`
    ).all(like, like),
    db.prepare(`SELECT id, full_name, email, phone, vip_tier FROM guests WHERE full_name LIKE ? OR email LIKE ? OR phone LIKE ? LIMIT 6`).all(like, like, like),
    db.prepare(`SELECT r.id, r.room_number, r.floor, r.status, rt.name_fr FROM rooms r JOIN room_types rt ON rt.slug = r.room_type_slug WHERE r.room_number LIKE ? OR rt.name_fr LIKE ? LIMIT 6`).all(like, like)
  ]);
  res.json({ reservations, guests, rooms });
});
operationsRouter.get("/reservations/:id", requirePermission("reservations.view"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const reservation = await db.prepare(
    `SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
              g.vip_tier, rt.name_fr as room_type_name, rm.room_number
       FROM reservations r
       JOIN guests g ON g.id = r.guest_id
       JOIN room_types rt ON rt.slug = r.room_type_slug
       LEFT JOIN rooms rm ON rm.id = r.room_id
       WHERE r.id = ? LIMIT 1`
  ).get(id);
  if (!reservation) {
    res.status(404).json({ error: "R\xE9servation introuvable." });
    return;
  }
  const [charges, payments, availableRooms] = await Promise.all([
    db.prepare(`SELECT * FROM reservation_charges WHERE reservation_id = ? ORDER BY created_at DESC`).all(id),
    db.prepare(`SELECT * FROM payments WHERE reservation_id = ? ORDER BY created_at DESC`).all(id),
    findAvailableRooms(reservation.room_type_slug, reservation.check_in, reservation.check_out, id)
  ]);
  res.json({ reservation, charges, payments, availableRooms });
});
operationsRouter.patch("/reservations/:id/room", requirePermission("reservations.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const roomId = req.body?.room_id ? Number(req.body.room_id) : null;
  await db.prepare(`UPDATE reservations SET room_id = ?, updated_at = datetime('now') WHERE id = ?`).run(roomId, id);
  await logActivity({
    user: req.user,
    action: "RESERVATION_ROOM_REASSIGNED",
    entityType: "reservation",
    entityId: id,
    details: `Chambre assign\xE9e ID ${roomId ?? "aucune"}`,
    ip: req.ip
  });
  res.json({ ok: true });
});
operationsRouter.post("/reservations", requirePermission("reservations.manage"), async (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const guestName = String(body.guestName || "").trim();
  const guestEmail = String(body.guestEmail || "").trim().toLowerCase();
  const guestPhone = String(body.guestPhone || "").trim();
  const roomSlug = String(body.roomSlug || "").trim();
  const checkIn = String(body.checkIn || "").trim();
  const checkOut = String(body.checkOut || "").trim();
  const adults = Math.max(1, Number(body.adults || 2));
  const children = Math.max(0, Number(body.children || 0));
  const status = ["Pending", "Confirmed"].includes(body.status) ? body.status : "Confirmed";
  const source = String(body.source || "Front Desk");
  const specialRequests = String(body.specialRequests || "").trim();
  if (!guestName || !roomSlug || !checkIn || !checkOut || checkOut <= checkIn) {
    res.status(400).json({ error: "Nom du client, cat\xE9gorie et dates valides requis." });
    return;
  }
  const quote = await calculateStayQuote({
    roomSlug,
    checkIn,
    checkOut,
    promoCode: String(body.promoCode || "")
  });
  if (quote.validationError) {
    res.status(400).json({ error: quote.validationError });
    return;
  }
  const freeRooms = await findAvailableRooms(roomSlug, checkIn, checkOut);
  if (freeRooms.length === 0) {
    res.status(409).json({ error: "Aucune chambre libre disponible pour ces dates." });
    return;
  }
  const assignedRoom = body.roomId ? freeRooms.find((r) => r.id === Number(body.roomId)) || freeRooms[0] : freeRooms[0];
  let guest = await db.prepare(`SELECT id FROM guests WHERE (LOWER(email) = ? AND email != '') OR (phone = ? AND phone != '') LIMIT 1`).get(guestEmail, guestPhone);
  if (!guest) {
    const info2 = await db.prepare(`INSERT INTO guests (full_name, email, phone) VALUES (?, ?, ?)`).run(guestName, guestEmail, guestPhone);
    guest = { id: Number(info2.lastInsertRowid) };
  }
  const reference = await generateReservationReference();
  const info = await db.prepare(
    `INSERT INTO reservations (
        reference, guest_id, room_type_slug, room_id, check_in, check_out, nights,
        adults, children, room_subtotal, addons_subtotal, discount_amount, tax_amount,
        total_amount, status, source, special_requests, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    reference,
    guest.id,
    roomSlug,
    assignedRoom.id,
    checkIn,
    checkOut,
    quote.nights,
    adults,
    children,
    quote.roomSubtotal,
    quote.addonsSubtotal,
    quote.discountAmount,
    quote.taxAmount,
    quote.totalAmount,
    status,
    source,
    specialRequests,
    req.user?.id ?? null
  );
  await logActivity({
    user: req.user,
    action: "ADMIN_RESERVATION_CREATED",
    entityType: "reservation",
    entityId: info.lastInsertRowid,
    details: `${reference} (${guestName}, ch. ${assignedRoom.room_number})`,
    ip: req.ip
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), reference });
});
operationsRouter.patch("/reservations/:id/status", requirePermission("reservations.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const nextStatus = String(req.body?.status || "").trim();
  const valid = ["Pending", "Confirmed", "Checked In", "Checked Out", "Cancelled", "No Show"];
  if (!valid.includes(nextStatus)) {
    res.status(400).json({ error: "Statut de r\xE9servation invalide." });
    return;
  }
  const existing = await db.prepare(`SELECT * FROM reservations WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "R\xE9servation introuvable." });
    return;
  }
  const roomIdUpdate = nextStatus === "Cancelled" || nextStatus === "No Show" ? null : existing.room_id;
  await db.prepare(`UPDATE reservations SET status = ?, room_id = ?, updated_at = datetime('now') WHERE id = ?`).run(nextStatus, roomIdUpdate, id);
  if (existing.room_id) {
    if (nextStatus === "Checked In") {
      await db.prepare(`UPDATE rooms SET status = 'Occupied', updated_at = datetime('now') WHERE id = ?`).run(existing.room_id);
    } else if (nextStatus === "Checked Out") {
      await db.prepare(`UPDATE rooms SET status = 'Available', housekeeping_status = 'Dirty', updated_at = datetime('now') WHERE id = ?`).run(existing.room_id);
    }
  }
  await logActivity({
    user: req.user,
    action: "RESERVATION_STATUS_UPDATED",
    entityType: "reservation",
    entityId: id,
    details: `${existing.reference}: ${existing.status} -> ${nextStatus}`,
    ip: req.ip
  });
  res.json({ ok: true, status: nextStatus });
});
operationsRouter.post("/reservations/:id/charges", requirePermission("finance.manage", "reservations.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const description = String(req.body?.description || "").trim();
  const category = String(req.body?.category || "Service").trim();
  const amount = Number(req.body?.amount || 0);
  if (!description || !Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: "Libell\xE9 et montant positif requis." });
    return;
  }
  await db.prepare(
    `INSERT INTO reservation_charges (reservation_id, description, category, amount, created_by)
       VALUES (?, ?, ?, ?, ?)`
  ).run(id, description, category, amount, req.user?.id ?? null);
  await recalculateReservationFinancials(id);
  await logActivity({
    user: req.user,
    action: "RESERVATION_CHARGE_ADDED",
    entityType: "reservation",
    entityId: id,
    details: `${description} (${amount} DZD)`,
    ip: req.ip
  });
  res.status(201).json({ ok: true });
});
operationsRouter.get("/frontdesk/today", requirePermission("checkin.manage", "reservations.view"), async (_req, res) => {
  const db = getDb();
  const today = getAlgiersToday();
  const baseSelect = `
    SELECT r.*, g.full_name as guest_name, g.phone as guest_phone, g.email as guest_email,
           rt.name_fr as room_type_name, rm.room_number, rm.housekeeping_status
    FROM reservations r
    JOIN guests g ON g.id = r.guest_id
    JOIN room_types rt ON rt.slug = r.room_type_slug
    LEFT JOIN rooms rm ON rm.id = r.room_id
  `;
  const [arrivals, departures, inHouse] = await Promise.all([
    db.prepare(`${baseSelect} WHERE r.check_in <= ? AND r.status IN ('Pending', 'Confirmed') ORDER BY r.check_in ASC`).all(today),
    db.prepare(`${baseSelect} WHERE r.check_out <= ? AND r.status = 'Checked In' ORDER BY r.check_out ASC`).all(today),
    db.prepare(`${baseSelect} WHERE r.status = 'Checked In' ORDER BY rm.room_number ASC`).all()
  ]);
  res.json({ today, arrivals, departures, inHouse });
});
operationsRouter.post("/frontdesk/checkin/:id", requirePermission("checkin.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM reservations WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "R\xE9servation introuvable." });
    return;
  }
  let roomId = existing.room_id;
  if (!roomId) {
    const free = await findAvailableRooms(existing.room_type_slug, existing.check_in, existing.check_out, id);
    if (free.length === 0) {
      res.status(409).json({ error: "Aucune chambre physique libre \xE0 assigner." });
      return;
    }
    roomId = free[0].id;
  }
  await db.prepare(
    `UPDATE reservations SET status = 'Checked In', room_id = ?, checked_in_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
  ).run(roomId, id);
  await db.prepare(`UPDATE rooms SET status = 'Occupied', updated_at = datetime('now') WHERE id = ?`).run(roomId);
  await logActivity({
    user: req.user,
    action: "FRONTDESK_CHECKIN",
    entityType: "reservation",
    entityId: id,
    details: `Check-in ${existing.reference}`,
    ip: req.ip
  });
  res.json({ ok: true, roomId });
});
operationsRouter.post("/frontdesk/checkout/:id", requirePermission("checkin.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM reservations WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "R\xE9servation introuvable." });
    return;
  }
  await db.prepare(
    `UPDATE reservations SET status = 'Checked Out', checked_out_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
  ).run(id);
  if (existing.room_id) {
    await db.prepare(`UPDATE rooms SET status = 'Available', housekeeping_status = 'Dirty', updated_at = datetime('now') WHERE id = ?`).run(existing.room_id);
    await db.prepare(
      `INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, notes, due_date)
         VALUES (?, 'Turnover Cleaning', 'High', 'Pending', ?, ?)`
    ).run(existing.room_id, `Remise en \xE9tat apr\xE8s d\xE9part (${existing.reference})`, getAlgiersToday());
  }
  await logActivity({
    user: req.user,
    action: "FRONTDESK_CHECKOUT",
    entityType: "reservation",
    entityId: id,
    details: `Check-out ${existing.reference}`,
    ip: req.ip
  });
  res.json({ ok: true });
});
operationsRouter.get("/rooms/overview", requirePermission("rooms.view"), async (_req, res) => {
  const db = getDb();
  const [roomTypes, rooms, pricingRules] = await Promise.all([
    db.prepare(`SELECT * FROM room_types ORDER BY sort_order ASC`).all(),
    db.prepare(
      `SELECT r.*, rt.name_fr as room_type_name
         FROM rooms r
         JOIN room_types rt ON rt.slug = r.room_type_slug
         ORDER BY r.floor ASC, r.room_number ASC`
    ).all(),
    db.prepare(`SELECT * FROM pricing_rules ORDER BY start_date ASC`).all()
  ]);
  res.json({ roomTypes, rooms, pricingRules });
});
operationsRouter.put("/room-types/:slug", requirePermission("rooms.manage", "pricing.manage"), async (req, res) => {
  const db = getDb();
  const slug = String(req.params.slug);
  const b = req.body ?? {};
  const existing = await db.prepare(`SELECT * FROM room_types WHERE slug = ?`).get(slug);
  if (!existing) {
    res.status(404).json({ error: "Cat\xE9gorie de chambre introuvable." });
    return;
  }
  await db.prepare(
    `UPDATE room_types SET
        name_fr = ?, name_en = ?, name_ar = ?,
        summary_fr = ?, summary_en = ?, summary_ar = ?,
        base_price = ?, weekend_price = ?, max_guests = ?, size_sqm = ?,
        min_stay = ?, rate_confirmed = ?, is_active = ?, updated_at = datetime('now')
       WHERE slug = ?`
  ).run(
    b.name_fr ?? existing.name_fr,
    b.name_en ?? existing.name_en,
    b.name_ar ?? existing.name_ar,
    b.summary_fr ?? existing.summary_fr,
    b.summary_en ?? existing.summary_en,
    b.summary_ar ?? existing.summary_ar,
    b.base_price !== void 0 ? Number(b.base_price) : existing.base_price,
    b.weekend_price !== void 0 ? b.weekend_price ? Number(b.weekend_price) : null : existing.weekend_price,
    b.max_guests !== void 0 ? Number(b.max_guests) : existing.max_guests,
    b.size_sqm !== void 0 ? Number(b.size_sqm) : existing.size_sqm,
    b.min_stay !== void 0 ? Number(b.min_stay) : existing.min_stay,
    b.rate_confirmed !== void 0 ? b.rate_confirmed ? 1 : 0 : existing.rate_confirmed,
    b.is_active !== void 0 ? b.is_active ? 1 : 0 : existing.is_active,
    slug
  );
  await logActivity({
    user: req.user,
    action: "ROOM_TYPE_UPDATED",
    entityType: "room_type",
    entityId: slug,
    details: `Mise \xE0 jour cat\xE9gorie ${slug} (${b.base_price ?? existing.base_price} DZD)`,
    ip: req.ip
  });
  res.json({ ok: true });
});
operationsRouter.post("/rooms", requirePermission("rooms.manage"), async (req, res) => {
  const db = getDb();
  const { room_number, floor = 1, room_type_slug, wing = "Fa\xE7ade Principale" } = req.body ?? {};
  if (!room_number || !room_type_slug) {
    res.status(400).json({ error: "Num\xE9ro et cat\xE9gorie de chambre requis." });
    return;
  }
  const info = await db.prepare(
    `INSERT INTO rooms (room_number, floor, room_type_slug, wing, status, housekeeping_status)
       VALUES (?, ?, ?, ?, 'Available', 'Clean')`
  ).run(String(room_number).trim(), Number(floor), String(room_type_slug), String(wing));
  await logActivity({
    user: req.user,
    action: "ROOM_CREATED",
    entityType: "room",
    entityId: info.lastInsertRowid,
    details: `Chambre ${room_number} ajout\xE9e`,
    ip: req.ip
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
operationsRouter.put("/rooms/:id", requirePermission("rooms.manage", "housekeeping.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "Chambre introuvable." });
    return;
  }
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE rooms SET
        status = ?, housekeeping_status = ?, is_blocked = ?, blocked_reason = ?, notes = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    b.status ?? existing.status,
    b.housekeeping_status ?? existing.housekeeping_status,
    b.is_blocked !== void 0 ? b.is_blocked ? 1 : 0 : existing.is_blocked,
    b.blocked_reason ?? existing.blocked_reason,
    b.notes ?? existing.notes,
    id
  );
  await logActivity({
    user: req.user,
    action: "ROOM_UPDATED",
    entityType: "room",
    entityId: id,
    details: `Chambre ${existing.room_number} \xB7 statut: ${b.status ?? existing.status}, m\xE9nage: ${b.housekeeping_status ?? existing.housekeeping_status}`,
    ip: req.ip
  });
  res.json({ ok: true });
});
operationsRouter.post("/pricing-rules", requirePermission("pricing.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.name || !b.start_date || !b.end_date) {
    res.status(400).json({ error: "Nom et p\xE9riode requis." });
    return;
  }
  const info = await db.prepare(
    `INSERT INTO pricing_rules (name, room_type_slug, rule_type, start_date, end_date, price_override, discount_percent, notes, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    String(b.name).trim(),
    b.room_type_slug || null,
    b.rule_type || "seasonal",
    String(b.start_date),
    String(b.end_date),
    b.price_override ? Number(b.price_override) : null,
    b.discount_percent ? Number(b.discount_percent) : null,
    String(b.notes || "")
  );
  await logActivity({
    user: req.user,
    action: "PRICING_RULE_CREATED",
    entityType: "pricing_rule",
    entityId: info.lastInsertRowid,
    details: `${b.name} (${b.start_date} -> ${b.end_date})`,
    ip: req.ip
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
operationsRouter.delete("/pricing-rules/:id", requirePermission("pricing.manage"), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM pricing_rules WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});
operationsRouter.get("/guests", requirePermission("guests.view"), async (req, res) => {
  const db = getDb();
  const search = String(req.query.search || "").trim();
  const params = [];
  let sql = `
    SELECT g.*,
      (SELECT COUNT(*) FROM reservations r WHERE r.guest_id = g.id) as stays_count,
      (SELECT COALESCE(SUM(r.total_amount), 0) FROM reservations r WHERE r.guest_id = g.id AND r.status != 'Cancelled') as total_spent
    FROM guests g
    WHERE 1=1
  `;
  if (search) {
    const like = `%${search}%`;
    sql += ` AND (g.full_name LIKE ? OR g.email LIKE ? OR g.phone LIKE ?)`;
    params.push(like, like, like);
  }
  sql += ` ORDER BY g.updated_at DESC LIMIT 200`;
  const guests = await db.prepare(sql).all(...params);
  res.json({ guests });
});
operationsRouter.put("/guests/:id", requirePermission("guests.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM guests WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "Client introuvable." });
    return;
  }
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE guests SET
        full_name = ?, email = ?, phone = ?, nationality = ?, vip_tier = ?,
        preferences = ?, internal_notes = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    b.full_name ?? existing.full_name,
    b.email ?? existing.email,
    b.phone ?? existing.phone,
    b.nationality ?? existing.nationality,
    b.vip_tier ?? existing.vip_tier,
    b.preferences ?? existing.preferences,
    b.internal_notes ?? existing.internal_notes,
    id
  );
  res.json({ ok: true });
});
operationsRouter.get("/housekeeping", requirePermission("housekeeping.view"), async (_req, res) => {
  const db = getDb();
  const [rooms, tasks] = await Promise.all([
    db.prepare(
      `SELECT r.*, rt.name_fr as room_type_name
         FROM rooms r
         JOIN room_types rt ON rt.slug = r.room_type_slug
         ORDER BY r.floor ASC, r.room_number ASC`
    ).all(),
    db.prepare(
      `SELECT t.*, r.room_number, r.floor, u.full_name as assignee_name
         FROM housekeeping_tasks t
         JOIN rooms r ON r.id = t.room_id
         LEFT JOIN users u ON u.id = t.assigned_to
         ORDER BY CASE t.status WHEN 'Pending' THEN 1 WHEN 'In Progress' THEN 2 ELSE 3 END, t.created_at DESC
         LIMIT 100`
    ).all()
  ]);
  res.json({ rooms, tasks });
});
operationsRouter.post("/housekeeping/tasks", requirePermission("housekeeping.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.room_id) {
    res.status(400).json({ error: "Chambre requise." });
    return;
  }
  const info = await db.prepare(
    `INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, notes, due_date)
       VALUES (?, ?, ?, 'Pending', ?, ?)`
  ).run(
    Number(b.room_id),
    String(b.task_type || "Nettoyage complet"),
    String(b.priority || "Normal"),
    String(b.notes || ""),
    String(b.due_date || getAlgiersToday())
  );
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
operationsRouter.patch("/housekeeping/tasks/:id", requirePermission("housekeeping.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM housekeeping_tasks WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "T\xE2che introuvable." });
    return;
  }
  const status = String(req.body?.status || existing.status);
  await db.prepare(
    `UPDATE housekeeping_tasks
       SET status = ?, completed_at = CASE WHEN ? = 'Completed' THEN datetime('now') ELSE completed_at END, updated_at = datetime('now')
       WHERE id = ?`
  ).run(status, status, id);
  if (status === "Completed") {
    await db.prepare(`UPDATE rooms SET housekeeping_status = 'Clean', updated_at = datetime('now') WHERE id = ?`).run(existing.room_id);
  }
  res.json({ ok: true });
});

// server/routes/business.ts
import fs2 from "node:fs";
import path2 from "node:path";
var businessRouter = createAsyncRouter();
businessRouter.get("/services", requirePermission("services.view"), async (_req, res) => {
  const db = getDb();
  const [services, diningVenues, requests] = await Promise.all([
    db.prepare(`SELECT * FROM hotel_services ORDER BY id ASC`).all(),
    db.prepare(`SELECT * FROM dining_venues ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM service_requests ORDER BY created_at DESC LIMIT 80`).all()
  ]);
  res.json({ services, diningVenues, requests });
});
businessRouter.put("/services/:id", requirePermission("services.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM hotel_services WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "Service introuvable." });
    return;
  }
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE hotel_services SET
        name_fr = ?, name_en = ?, name_ar = ?, price = ?, billing = ?,
        is_offered = ?, is_enabled = ?, schedule = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    b.name_fr ?? existing.name_fr,
    b.name_en ?? existing.name_en,
    b.name_ar ?? existing.name_ar,
    b.price !== void 0 ? Number(b.price) : existing.price,
    b.billing ?? existing.billing,
    b.is_offered !== void 0 ? b.is_offered ? 1 : 0 : existing.is_offered,
    b.is_enabled !== void 0 ? b.is_enabled ? 1 : 0 : existing.is_enabled,
    b.schedule ?? existing.schedule,
    id
  );
  res.json({ ok: true });
});
businessRouter.put("/dining/:id", requirePermission("services.manage", "cms.manage"), async (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const existing = await db.prepare(`SELECT * FROM dining_venues WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "Espace de restauration introuvable." });
    return;
  }
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE dining_venues SET
        name_fr = ?, name_en = ?, name_ar = ?,
        description_fr = ?, description_en = ?, description_ar = ?,
        hours_fr = ?, hours_en = ?, hours_ar = ?,
        menu_note_fr = ?, menu_note_en = ?, menu_note_ar = ?,
        menu_categories_json = ?, hours_confirmed = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    b.name_fr ?? existing.name_fr,
    b.name_en ?? existing.name_en,
    b.name_ar ?? existing.name_ar,
    b.description_fr ?? existing.description_fr,
    b.description_en ?? existing.description_en,
    b.description_ar ?? existing.description_ar,
    b.hours_fr ?? existing.hours_fr,
    b.hours_en ?? existing.hours_en,
    b.hours_ar ?? existing.hours_ar,
    b.menu_note_fr ?? existing.menu_note_fr,
    b.menu_note_en ?? existing.menu_note_en,
    b.menu_note_ar ?? existing.menu_note_ar,
    b.menu_categories_json !== void 0 ? typeof b.menu_categories_json === "string" ? b.menu_categories_json : JSON.stringify(b.menu_categories_json) : existing.menu_categories_json,
    b.hours_confirmed !== void 0 ? b.hours_confirmed ? 1 : 0 : existing.hours_confirmed,
    b.is_active !== void 0 ? b.is_active ? 1 : 0 : existing.is_active,
    id
  );
  await logActivity({
    user: req.user,
    action: "DINING_VENUE_UPDATED",
    entityType: "dining_venue",
    entityId: id,
    details: `Mise \xE0 jour ${id}`,
    ip: req.ip
  });
  res.json({ ok: true });
});
businessRouter.get("/events", requirePermission("events.view"), async (_req, res) => {
  const db = getDb();
  const [spaces, inquiries] = await Promise.all([
    db.prepare(`SELECT * FROM event_spaces ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM event_inquiries ORDER BY created_at DESC LIMIT 120`).all()
  ]);
  res.json({ spaces, inquiries });
});
businessRouter.put("/events/spaces/:id", requirePermission("events.manage", "cms.manage"), async (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const existing = await db.prepare(`SELECT * FROM event_spaces WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "Espace \xE9v\xE9nementiel introuvable." });
    return;
  }
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE event_spaces SET
        name_fr = ?, name_en = ?, name_ar = ?,
        description_fr = ?, description_en = ?, description_ar = ?,
        capacity_note_fr = ?, capacity_note_en = ?, capacity_note_ar = ?,
        capacity_confirmed = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    b.name_fr ?? existing.name_fr,
    b.name_en ?? existing.name_en,
    b.name_ar ?? existing.name_ar,
    b.description_fr ?? existing.description_fr,
    b.description_en ?? existing.description_en,
    b.description_ar ?? existing.description_ar,
    b.capacity_note_fr ?? existing.capacity_note_fr,
    b.capacity_note_en ?? existing.capacity_note_en,
    b.capacity_note_ar ?? existing.capacity_note_ar,
    b.capacity_confirmed !== void 0 ? b.capacity_confirmed ? 1 : 0 : existing.capacity_confirmed,
    b.is_active !== void 0 ? b.is_active ? 1 : 0 : existing.is_active,
    id
  );
  await logActivity({
    user: req.user,
    action: "EVENT_SPACE_UPDATED",
    entityType: "event_space",
    entityId: id,
    details: `Espace \xE9v\xE9nementiel ${id} mis \xE0 jour`,
    ip: req.ip
  });
  res.json({ ok: true });
});
businessRouter.patch("/events/inquiries/:id", requirePermission("events.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE event_inquiries SET status = COALESCE(?, status), staff_notes = COALESCE(?, staff_notes), updated_at = datetime('now') WHERE id = ?`
  ).run(b.status ?? null, b.staff_notes ?? null, id);
  res.json({ ok: true });
});
businessRouter.get("/promotions", requirePermission("promotions.manage", "dashboard.view"), async (_req, res) => {
  const db = getDb();
  const promotions = await db.prepare(`SELECT * FROM promotions ORDER BY created_at DESC`).all();
  res.json({ promotions });
});
businessRouter.post("/promotions", requirePermission("promotions.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  const code = String(b.code || "").trim().toUpperCase();
  if (!code || !b.title_fr || !b.start_date || !b.end_date) {
    res.status(400).json({ error: "Code, titre et p\xE9riode requis." });
    return;
  }
  const info = await db.prepare(
    `INSERT INTO promotions (
        title_fr, title_en, title_ar, code,
        description_fr, description_en, description_ar,
        image_url, discount_type, discount_value, start_date, end_date,
        applicable_rooms_json, booking_conditions, min_nights, is_active, show_on_website
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    b.title_fr,
    b.title_en || b.title_fr,
    b.title_ar || b.title_fr,
    code,
    b.description_fr || "",
    b.description_en || b.description_fr || "",
    b.description_ar || b.description_fr || "",
    b.image_url || "/images/balcony-lighthouse-view.jpg",
    b.discount_type === "fixed" ? "fixed" : "percentage",
    Number(b.discount_value || 10),
    String(b.start_date),
    String(b.end_date),
    JSON.stringify(Array.isArray(b.applicable_rooms) ? b.applicable_rooms : []),
    String(b.booking_conditions || ""),
    Math.max(1, Number(b.min_nights || 1)),
    b.show_on_website !== false ? 1 : 0
  );
  await logActivity({
    user: req.user,
    action: "PROMOTION_CREATED",
    entityType: "promotion",
    entityId: info.lastInsertRowid,
    details: `Code ${code} cr\xE9\xE9`,
    ip: req.ip
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
businessRouter.put("/promotions/:id", requirePermission("promotions.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM promotions WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "Promotion introuvable." });
    return;
  }
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE promotions SET
        title_fr = ?, title_en = ?, title_ar = ?,
        discount_value = ?, is_active = ?, show_on_website = ?, updated_at = datetime('now')
       WHERE id = ?`
  ).run(
    b.title_fr ?? existing.title_fr,
    b.title_en ?? existing.title_en,
    b.title_ar ?? existing.title_ar,
    b.discount_value !== void 0 ? Number(b.discount_value) : existing.discount_value,
    b.is_active !== void 0 ? b.is_active ? 1 : 0 : existing.is_active,
    b.show_on_website !== void 0 ? b.show_on_website ? 1 : 0 : existing.show_on_website,
    id
  );
  res.json({ ok: true });
});
businessRouter.delete("/promotions/:id", requirePermission("promotions.manage"), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM promotions WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});
businessRouter.get("/reviews", requirePermission("reviews.manage"), async (_req, res) => {
  const db = getDb();
  const reviews = await db.prepare(`SELECT * FROM reviews ORDER BY created_at DESC LIMIT 120`).all();
  res.json({ reviews });
});
businessRouter.patch("/reviews/:id", requirePermission("reviews.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE reviews SET
        status = COALESCE(?, status),
        is_featured = COALESCE(?, is_featured),
        reply = COALESCE(?, reply),
        replied_by = CASE WHEN ? IS NOT NULL THEN ? ELSE replied_by END,
        replied_at = CASE WHEN ? IS NOT NULL THEN datetime('now') ELSE replied_at END
       WHERE id = ?`
  ).run(
    b.status ?? null,
    b.is_featured !== void 0 ? b.is_featured ? 1 : 0 : null,
    b.reply ?? null,
    b.reply ?? null,
    req.user?.id ?? null,
    b.reply ?? null,
    id
  );
  res.json({ ok: true });
});
businessRouter.get("/finance/overview", requirePermission("finance.view"), async (_req, res) => {
  const db = getDb();
  const [payments, summaryRow, unpaidReservations] = await Promise.all([
    db.prepare(
      `SELECT p.*, r.reference as reservation_reference, g.full_name as guest_name
         FROM payments p
         LEFT JOIN reservations r ON r.id = p.reservation_id
         LEFT JOIN guests g ON g.id = p.guest_id
         ORDER BY p.created_at DESC
         LIMIT 120`
    ).all(),
    db.prepare(
      `SELECT
          COALESCE(SUM(CASE WHEN type != 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as total_received,
          COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as total_refunded
         FROM payments`
    ).get(),
    db.prepare(
      `SELECT r.id, r.reference, r.total_amount, r.paid_amount, r.payment_status, r.status, g.full_name as guest_name
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         WHERE r.status IN ('Confirmed', 'Checked In', 'Checked Out') AND r.payment_status != 'Paid'
         ORDER BY r.check_in ASC
         LIMIT 40`
    ).all()
  ]);
  res.json({
    payments,
    summary: {
      totalReceived: Number(summaryRow?.total_received || 0),
      totalRefunded: Number(summaryRow?.total_refunded || 0),
      netRevenue: Math.max(0, Number(summaryRow?.total_received || 0) - Number(summaryRow?.total_refunded || 0))
    },
    unpaidReservations
  });
});
businessRouter.post("/payments", requirePermission("finance.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  const amount = Number(b.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: "Montant positif requis." });
    return;
  }
  const reservationId = b.reservation_id ? Number(b.reservation_id) : null;
  let guestId = b.guest_id ? Number(b.guest_id) : null;
  if (reservationId && !guestId) {
    const r = await db.prepare(`SELECT guest_id FROM reservations WHERE id = ?`).get(reservationId);
    guestId = r?.guest_id ?? null;
  }
  const info = await db.prepare(
    `INSERT INTO payments (reservation_id, guest_id, type, category, amount, currency, method, status, reference_code, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, 'DZD', ?, 'Completed', ?, ?, ?)`
  ).run(
    reservationId,
    guestId,
    String(b.type || "Payment"),
    String(b.category || "Accommodation"),
    amount,
    String(b.method || "Cash"),
    String(b.reference_code || ""),
    String(b.notes || ""),
    req.user?.id ?? null
  );
  if (reservationId) {
    await recalculateReservationFinancials(reservationId);
  }
  await logActivity({
    user: req.user,
    action: "PAYMENT_RECORDED",
    entityType: "payment",
    entityId: info.lastInsertRowid,
    details: `${b.type || "Payment"} ${amount} DZD (${b.method || "Cash"})`,
    ip: req.ip
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
businessRouter.get("/reports", requirePermission("reports.view"), async (_req, res) => {
  const db = getDb();
  const [byRoomType, bySource, byStatus] = await Promise.all([
    db.prepare(
      `SELECT rt.name_fr as name, COUNT(r.id) as bookings, COALESCE(SUM(r.nights), 0) as nights,
                COALESCE(SUM(r.total_amount), 0) as revenue
         FROM room_types rt
         LEFT JOIN reservations r ON r.room_type_slug = rt.slug AND r.status != 'Cancelled'
         GROUP BY rt.slug`
    ).all(),
    db.prepare(
      `SELECT source, COUNT(*) as bookings, COALESCE(SUM(total_amount), 0) as revenue
         FROM reservations WHERE status != 'Cancelled' GROUP BY source`
    ).all(),
    db.prepare(`SELECT status, COUNT(*) as count FROM reservations GROUP BY status`).all()
  ]);
  res.json({ byRoomType, bySource, byStatus, generatedAt: getAlgiersToday() });
});
businessRouter.get("/cms", requirePermission("cms.manage"), async (_req, res) => {
  const db = getDb();
  const rows = await db.prepare(`SELECT * FROM cms_content ORDER BY section_key ASC`).all();
  res.json({ sections: rows });
});
businessRouter.put("/cms/:sectionKey", requirePermission("cms.manage"), async (req, res) => {
  const db = getDb();
  const sectionKey = String(req.params.sectionKey).trim().slice(0, 60);
  const content = req.body?.content ?? {};
  const publish = Boolean(req.body?.publish);
  const jsonStr = JSON.stringify(content);
  const existing = await db.prepare(`SELECT section_key, published_json FROM cms_content WHERE section_key = ?`).get(sectionKey);
  if (!existing) {
    await db.prepare(
      `INSERT INTO cms_content (section_key, draft_json, published_json, updated_by, updated_at, published_at)
         VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
    ).run(sectionKey, jsonStr, publish ? jsonStr : "{}", req.user?.id ?? null);
  } else {
    await db.prepare(
      `UPDATE cms_content
         SET draft_json = ?,
             published_json = CASE WHEN ? = 1 THEN ? ELSE published_json END,
             updated_by = ?,
             updated_at = datetime('now'),
             published_at = CASE WHEN ? = 1 THEN datetime('now') ELSE published_at END
         WHERE section_key = ?`
    ).run(jsonStr, publish ? 1 : 0, jsonStr, req.user?.id ?? null, publish ? 1 : 0, sectionKey);
  }
  await logActivity({
    user: req.user,
    action: publish ? "CMS_SECTION_PUBLISHED" : "CMS_SECTION_SAVED",
    entityType: "cms",
    entityId: sectionKey,
    details: `Section ${sectionKey} ${publish ? "publi\xE9e" : "enregistr\xE9e en brouillon"}`,
    ip: req.ip
  });
  res.json({ ok: true });
});
businessRouter.post("/cms/publish-all", requirePermission("cms.manage"), async (req, res) => {
  const db = getDb();
  await db.prepare(`UPDATE cms_content SET published_json = draft_json, published_at = datetime('now')`).run();
  await logActivity({
    user: req.user,
    action: "CMS_PUBLISH_ALL",
    entityType: "cms",
    details: "Publication globale des sections CMS",
    ip: req.ip
  });
  res.json({ ok: true });
});
businessRouter.get("/gallery", requirePermission("media.manage", "cms.manage"), async (_req, res) => {
  const db = getDb();
  const items = await db.prepare(`SELECT * FROM gallery_items ORDER BY sort_order ASC, created_at DESC`).all();
  res.json({ items });
});
businessRouter.post("/gallery", requirePermission("media.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.src) {
    res.status(400).json({ error: "URL image requise." });
    return;
  }
  const id = `img-${Date.now()}`;
  await db.prepare(
    `INSERT INTO gallery_items (id, src, figure_number, category, aspect, alt_fr, alt_en, alt_ar, caption_fr, caption_en, caption_ar, location_fr, location_en, location_ar, sort_order, is_visible)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    id,
    String(b.src),
    String(b.figure_number || "10"),
    String(b.category || "architecture"),
    b.aspect === "portrait" ? "portrait" : "landscape",
    String(b.alt_fr || b.caption_fr || "H\xF4tel C\xE9sar\xE9e"),
    String(b.alt_en || b.alt_fr || "H\xF4tel C\xE9sar\xE9e"),
    String(b.alt_ar || b.alt_fr || "\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A"),
    String(b.caption_fr || ""),
    String(b.caption_en || b.caption_fr || ""),
    String(b.caption_ar || b.caption_fr || ""),
    String(b.location_fr || "H\xF4tel C\xE9sar\xE9e, Cherchell"),
    String(b.location_en || "H\xF4tel C\xE9sar\xE9e, Cherchell"),
    String(b.location_ar || "\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A\u060C \u0634\u0631\u0634\u0627\u0644"),
    Number(b.sort_order || 99)
  );
  res.status(201).json({ ok: true, id });
});
businessRouter.patch("/gallery/:id", requirePermission("media.manage"), async (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const existing = await db.prepare(`SELECT * FROM gallery_items WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "M\xE9dia introuvable." });
    return;
  }
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE gallery_items SET
        category = ?, caption_fr = ?, caption_en = ?, caption_ar = ?, is_visible = ?, sort_order = ?
       WHERE id = ?`
  ).run(
    b.category ?? existing.category,
    b.caption_fr ?? existing.caption_fr,
    b.caption_en ?? existing.caption_en,
    b.caption_ar ?? existing.caption_ar,
    b.is_visible !== void 0 ? b.is_visible ? 1 : 0 : existing.is_visible,
    b.sort_order !== void 0 ? Number(b.sort_order) : existing.sort_order,
    id
  );
  res.json({ ok: true });
});
businessRouter.delete("/gallery/:id", requirePermission("media.manage"), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM gallery_items WHERE id = ?`).run(String(req.params.id));
  res.json({ ok: true });
});
businessRouter.post("/media/upload", requirePermission("media.manage"), async (req, res) => {
  const { filename, dataUrl } = req.body ?? {};
  const match = String(dataUrl || "").match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) {
    res.status(400).json({ error: "Format image invalide (JPEG, PNG ou WebP requis)." });
    return;
  }
  const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 8 * 1024 * 1024) {
    res.status(400).json({ error: "Fichier trop volumineux (max 8 Mo)." });
    return;
  }
  const safeBase = String(filename || "photo").replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 48);
  const outName = `${Date.now()}-${safeBase}.${ext}`;
  const uploadsDir = process.env.VERCEL ? path2.join("/tmp", "cesaree-hotel-uploads") : path2.resolve(process.cwd(), "public", "uploads");
  fs2.mkdirSync(uploadsDir, { recursive: true });
  fs2.writeFileSync(path2.join(uploadsDir, outName), buf);
  res.status(201).json({ ok: true, url: `/uploads/${outName}` });
});
businessRouter.get("/staff", requirePermission("staff.manage"), async (_req, res) => {
  const db = getDb();
  const users = await db.prepare(
    `SELECT id, full_name, email, phone, role, permissions_json, is_active, last_login_at, created_at
       FROM users ORDER BY id ASC`
  ).all();
  res.json({ users });
});
businessRouter.post("/staff", requirePermission("staff.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  const email = String(b.email || "").trim().toLowerCase();
  const fullName = String(b.full_name || "").trim();
  const password = String(b.password || "");
  const role = b.role in ROLE_DEFAULT_PERMISSIONS ? b.role : "receptionist";
  if (!fullName || !email || password.length < 8) {
    res.status(400).json({ error: "Nom, e-mail et mot de passe (8 car. min) requis." });
    return;
  }
  const info = await db.prepare(
    `INSERT INTO users (full_name, email, phone, password_hash, role, permissions_json, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
  ).run(
    fullName,
    email,
    String(b.phone || ""),
    hashPassword(password),
    role,
    JSON.stringify(ROLE_DEFAULT_PERMISSIONS[role])
  );
  await logActivity({
    user: req.user,
    action: "STAFF_CREATED",
    entityType: "user",
    entityId: info.lastInsertRowid,
    details: `${fullName} (${role})`,
    ip: req.ip
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
businessRouter.put("/staff/:id", requirePermission("staff.manage"), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
  if (!existing) {
    res.status(404).json({ error: "Utilisateur introuvable." });
    return;
  }
  const b = req.body ?? {};
  const nextRole = b.role && b.role in ROLE_DEFAULT_PERMISSIONS ? b.role : existing.role;
  const nextHash = b.password && String(b.password).length >= 8 ? hashPassword(String(b.password)) : existing.password_hash;
  await db.prepare(
    `UPDATE users SET full_name = ?, role = ?, permissions_json = ?, is_active = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    b.full_name ?? existing.full_name,
    nextRole,
    JSON.stringify(ROLE_DEFAULT_PERMISSIONS[nextRole]),
    b.is_active !== void 0 ? b.is_active ? 1 : 0 : existing.is_active,
    nextHash,
    id
  );
  res.json({ ok: true });
});
businessRouter.get("/notifications", requirePermission("notifications.view"), async (_req, res) => {
  const db = getDb();
  const [notifications, inquiries] = await Promise.all([
    db.prepare(`SELECT * FROM notifications ORDER BY created_at DESC LIMIT 80`).all(),
    db.prepare(`SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 100`).all()
  ]);
  res.json({ notifications, inquiries });
});
businessRouter.patch("/notifications/:id/read", requirePermission("notifications.view"), async (req, res) => {
  const db = getDb();
  await db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});
businessRouter.patch("/inquiries/:id", requirePermission("notifications.view"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE inquiries SET status = COALESCE(?, status), staff_notes = COALESCE(?, staff_notes), updated_at = datetime('now') WHERE id = ?`
  ).run(b.status ?? null, b.staff_notes ?? null, Number(req.params.id));
  res.json({ ok: true });
});
businessRouter.get("/activity-logs", requirePermission("logs.view"), async (_req, res) => {
  const db = getDb();
  const logs = await db.prepare(`SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 150`).all();
  res.json({ logs });
});
businessRouter.get("/settings", requirePermission("dashboard.view"), async (_req, res) => {
  const settings = await getHotelSettings();
  res.json({ settings });
});
businessRouter.put("/settings", requirePermission("settings.manage"), async (req, res) => {
  const db = getDb();
  const current = await getHotelSettings();
  const patch = req.body?.settings ?? req.body ?? {};
  const merged = {
    ...current,
    ...patch,
    tagline: { ...current.tagline, ...patch.tagline || {} },
    address: { ...current.address, ...patch.address || {} },
    receptionHours: { ...current.receptionHours, ...patch.receptionHours || {} },
    reservationPolicy: { ...current.reservationPolicy, ...patch.reservationPolicy || {} },
    cancellationPolicy: { ...current.cancellationPolicy, ...patch.cancellationPolicy || {} },
    privacyPolicy: { ...current.privacyPolicy, ...patch.privacyPolicy || {} },
    websiteIntegration: { ...current.websiteIntegration, ...patch.websiteIntegration || {} }
  };
  await db.prepare(
    `INSERT INTO hotel_settings (key, value_json, updated_at)
       VALUES ('general', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
  ).run(JSON.stringify(merged));
  await logActivity({
    user: req.user,
    action: "SETTINGS_UPDATED",
    entityType: "settings",
    details: "Param\xE8tres g\xE9n\xE9raux de l\u2019h\xF4tel mis \xE0 jour",
    ip: req.ip
  });
  res.json({ ok: true, settings: merged });
});

// src/lib/mapNavigation.ts
var CESAREE_HOTEL_POSITION = {
  lat: 36.6064,
  lng: 2.1876
};
var VERIFIED_CHERCHELL_PLACES = [
  {
    id: "hotel-cesaree",
    position: CESAREE_HOTEL_POSITION,
    category: "hotel",
    name: {
      fr: "H\xF4tel C\xE9sar\xE9e",
      en: "H\xF4tel C\xE9sar\xE9e",
      ar: "\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A"
    },
    description: {
      fr: "Rue Abdelhak Noufi, centre historique de Cherchell.",
      en: "Rue Abdelhak Noufi, historic center of Cherchell.",
      ar: "\u0634\u0627\u0631\u0639 \u0639\u0628\u062F \u0627\u0644\u062D\u0642 \u0646\u0648\u0641\u064A\u060C \u0648\u0633\u0637 \u0645\u062F\u064A\u0646\u0629 \u0634\u0631\u0634\u0627\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A."
    }
  },
  {
    id: "place-romaine",
    position: { lat: 36.6075, lng: 2.1889 },
    category: "square",
    name: {
      fr: "Place des Martyrs (Place Romaine)",
      en: "Martyrs Square (Roman Square)",
      ar: "\u0633\u0627\u062D\u0629 \u0627\u0644\u0634\u0647\u062F\u0627\u0621 (\u0627\u0644\u0633\u0627\u062D\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629)"
    },
    description: {
      fr: "Esplanade historique bord\xE9e de vestiges antiques, de palmiers et d\u2019arbres centenaires face \xE0 la M\xE9diterran\xE9e.",
      en: "Historic sea-facing esplanade lined with ancient columns, palms, and mature greenery.",
      ar: "\u0633\u0627\u062D\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0645\u0637\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637\u060C \u062A\u0636\u0645 \u0623\u0639\u0645\u062F\u0629 \u0623\u062B\u0631\u064A\u0629 \u0648\u0623\u0634\u062C\u0627\u0631\u0627\u064B \u0645\u0639\u0645\u0631\u0629."
    }
  },
  {
    id: "musee-cherchell",
    position: { lat: 36.6068, lng: 2.1895 },
    category: "heritage",
    name: {
      fr: "Mus\xE9e Public National de Cherchell",
      en: "National Public Museum of Cherchell",
      ar: "\u0627\u0644\u0645\u062A\u062D\u0641 \u0627\u0644\u0639\u0645\u0648\u0645\u064A \u0627\u0644\u0648\u0637\u0646\u064A \u0644\u0634\u0631\u0634\u0627\u0644"
    },
    description: {
      fr: "Inaugur\xE9 en 1908, abritant l\u2019une des collections les plus remarquables de sculptures et mosa\xEFques de C\xE9sar\xE9e de Maur\xE9tanie.",
      en: "Opened in 1908, housing remarkable Roman-Mauretanian sculptures and mosaics from ancient Caesarea.",
      ar: "\u0623\u064F\u0646\u0634\u0626 \u0639\u0627\u0645 1908 \u0648\u064A\u0636\u0645 \u0645\u062C\u0645\u0648\u0639\u0629 \u0646\u0627\u062F\u0631\u0629 \u0645\u0646 \u0627\u0644\u062A\u0645\u0627\u062B\u064A\u0644 \u0648\u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0645\u0646 \u0639\u0635\u0631 \u0642\u064A\u0635\u0631\u064A\u0629 \u0627\u0644\u0645\u0648\u0631\u064A\u0637\u0627\u0646\u064A\u0629."
    }
  },
  {
    id: "phare-cherchell",
    position: { lat: 36.6119, lng: 2.1879 },
    category: "maritime",
    name: {
      fr: "Phare & Port de Cherchell",
      en: "Cherchell Lighthouse & Harbor",
      ar: "\u0645\u0646\u0627\u0631\u0629 \u0648\u0645\u064A\u0646\u0627\u0621 \u0634\u0631\u0634\u0627\u0644"
    },
    description: {
      fr: "Rep\xE8re maritime embl\xE9matique sur l\u2019\xEElot Joinville, visible depuis les balcons de l\u2019h\xF4tel orient\xE9s vers la mer.",
      en: "Iconic white coastal lighthouse visible from the hotel\u2019s sea-facing wrought-iron balconies.",
      ar: "\u0645\u0639\u0644\u0645 \u0628\u062D\u0631\u064A \u0628\u0627\u0631\u0632 \u064A\u0638\u0647\u0631 \u0645\u0646 \u0634\u0631\u0641\u0627\u062A \u0627\u0644\u0641\u0646\u062F\u0642 \u0627\u0644\u0645\u0637\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637."
    }
  },
  {
    id: "theatre-romain",
    position: { lat: 36.6054, lng: 2.1922 },
    category: "heritage",
    name: {
      fr: "Th\xE9\xE2tre Romain de C\xE9sar\xE9e",
      en: "Roman Theatre of Caesarea",
      ar: "\u0627\u0644\u0645\u0633\u0631\u062D \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A \u0644\u0642\u064A\u0635\u0631\u064A\u0629"
    },
    description: {
      fr: "Vestige majeur de la capitale antique fond\xE9e sous le r\xE8gne de Juba II.",
      en: "Major archaeological monument of ancient Caesarea of Mauretania.",
      ar: "\u0645\u0639\u0644\u0645 \u0623\u062B\u0631\u064A \u0631\u0626\u064A\u0633\u064A \u0645\u0646 \u0639\u0627\u0635\u0645\u0629 \u0645\u0648\u0631\u064A\u0637\u0627\u0646\u064A\u0627 \u0627\u0644\u0642\u062F\u064A\u0645\u0629."
    }
  },
  {
    id: "thermes-ouest",
    position: { lat: 36.6059, lng: 2.1828 },
    category: "heritage",
    name: {
      fr: "Thermes de l\u2019Ouest",
      en: "Western Roman Baths",
      ar: "\u0627\u0644\u062D\u0645\u0627\u0645\u0627\u062A \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0627\u0644\u063A\u0631\u0628\u064A\u0629"
    },
    description: {
      fr: "Ensemble thermal antique surplombant le littoral m\xE9diterran\xE9en de Cherchell.",
      en: "Ancient Roman bath complex overlooking the western shoreline of Cherchell.",
      ar: "\u0645\u062C\u0645\u0639 \u062D\u0645\u0627\u0645\u0627\u062A \u0631\u0648\u0645\u0627\u0646\u064A \u0623\u062B\u0631\u064A \u064A\u0637\u0644 \u0639\u0644\u0649 \u0627\u0644\u0633\u0627\u062D\u0644 \u0627\u0644\u063A\u0631\u0628\u064A \u0644\u0634\u0631\u0634\u0627\u0644."
    }
  }
];

// server/ai/cesareeTools.ts
function createEmptyArtifacts() {
  return {
    accommodations: [],
    quote: null,
    dining: [],
    events: [],
    mapPreview: false,
    uiActions: [],
    handover: null
  };
}
function pickLocalized(row, prefix, locale) {
  if (locale === "ar") return String(row[`${prefix}_ar`] || row[`${prefix}_fr`] || row[`${prefix}_en`] || "");
  if (locale === "en") return String(row[`${prefix}_en`] || row[`${prefix}_fr`] || "");
  return String(row[`${prefix}_fr`] || row[`${prefix}_en`] || "");
}
async function buildLiveHotelKnowledgeContext(locale) {
  const db = getDb();
  const settings = await getHotelSettings();
  const today = getAlgiersToday();
  const [rooms, dining, events, promos, faqs] = await Promise.all([
    db.prepare(`SELECT * FROM room_types WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM dining_venues WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM event_spaces WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM promotions WHERE is_active = 1 AND show_on_website = 1 AND start_date <= ? AND end_date >= ?`).all(today, today),
    db.prepare(`SELECT * FROM ai_faqs WHERE is_active = 1 ORDER BY sort_order ASC`).all()
  ]);
  const lines = [
    `Date locale (Alg\xE9rie): ${today}`,
    `H\xF4tel: ${settings.hotelName} \u2014 Devise officielle: "${settings.motto}"`,
    `Adresse v\xE9rifi\xE9e: ${settings.address[locale]} (${settings.coordinates})`,
    settings.phone ? `T\xE9l\xE9phone r\xE9ception: ${settings.phone}` : "T\xE9l\xE9phone: communiqu\xE9 via la page Contact.",
    settings.email ? `E-mail: ${settings.email}` : "E-mail officiel: en cours de validation par la direction (formulaire en ligne disponible).",
    `Horaires r\xE9ception: ${settings.receptionHours[locale]}`,
    `Politique r\xE9servation: ${settings.reservationPolicy[locale]}`,
    `Politique annulation: ${settings.cancellationPolicy[locale]}`,
    `Histoire v\xE9rifi\xE9e: \xC9difice patrimonial de Cherchell (antique C\xE9sar\xE9e de Maur\xE9tanie), h\xE9ritage architectural vers 1910, enti\xE8rement r\xE9nov\xE9 et rouvert en septembre 2024. Ne jamais inventer de c\xE9l\xE9brit\xE9s, r\xE9compenses ou dates non v\xE9rifi\xE9es.`,
    "",
    "CAT\xC9GORIES DE CHAMBRES:",
    ...rooms.map(
      (r) => `- ${pickLocalized(r, "name", locale)} (slug: ${r.slug}) | Capacit\xE9 max: ${r.max_guests} pers. | Lit: ${pickLocalized(r, "beds", locale)} | Tarif indicatif: ${r.base_price} ${settings.currency}/nuit (${r.rate_confirmed ? "confirm\xE9" : "\xE0 confirmer par la direction"})`
    ),
    "",
    "RESTAURATION & SALON DE TH\xC9:",
    ...dining.map(
      (d) => `- ${pickLocalized(d, "name", locale)}: ${pickLocalized(d, "description", locale)} | Horaires: ${pickLocalized(d, "hours", locale)}`
    ),
    "",
    "\xC9V\xC9NEMENTS & CONF\xC9RENCES:",
    ...events.map(
      (ev) => `- ${pickLocalized(ev, "name", locale)}: ${pickLocalized(ev, "capacity_note", locale)}`
    )
  ];
  if (promos.length > 0) {
    lines.push(
      "",
      "OFFRES ACTIVES:",
      ...promos.map(
        (p) => `- Code ${p.code}: ${pickLocalized(p, "title", locale)} (${p.discount_type === "percentage" ? `${p.discount_value}%` : `${p.discount_value} ${settings.currency}`}, min ${p.min_nights} nuits)`
      )
    );
  }
  if (faqs.length > 0) {
    lines.push(
      "",
      "QUESTIONS FR\xC9QUENTES:",
      ...faqs.map((f) => `Q: ${pickLocalized(f, "question", locale)} -> R: ${pickLocalized(f, "answer", locale)}`)
    );
  }
  return lines.join("\n");
}
var CESAREE_LLM_TOOLS = [
  {
    type: "function",
    function: {
      name: "search_accommodations",
      description: "List active H\xF4tel C\xE9sar\xE9e room categories with live operational availability and configurable rates.",
      parameters: {
        type: "object",
        properties: {
          guests: { type: "number", description: "Optional minimum guest capacity" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "check_availability_and_quote",
      description: "Check live room availability and compute an indicative/confirmed quote in DZD for specific stay dates.",
      parameters: {
        type: "object",
        properties: {
          roomSlug: { type: "string", description: "Room category slug" },
          checkIn: { type: "string", description: "Check-in ISO date YYYY-MM-DD" },
          checkOut: { type: "string", description: "Check-out ISO date YYYY-MM-DD" },
          promoCode: { type: "string", description: "Optional promo code" }
        },
        required: ["checkIn", "checkOut"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_dining_and_events",
      description: "Retrieve verified Restaurant, Caf\xE9/Salon de Th\xE9, and Events/Conferences spaces.",
      parameters: { type: "object", properties: {} }
    }
  },
  {
    type: "function",
    function: {
      name: "get_location_and_heritage",
      description: "Retrieve verified Cherchell location coordinates, landmarks, and architectural heritage timeline.",
      parameters: { type: "object", properties: {} }
    }
  },
  {
    type: "function",
    function: {
      name: "get_booking_status",
      description: "Look up an existing reservation status by its CS-* reference.",
      parameters: {
        type: "object",
        properties: {
          reference: { type: "string", description: "Reservation reference e.g. CS-261208-1234" }
        },
        required: ["reference"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "navigate_site",
      description: "Guide the visitor to a page on the H\xF4tel C\xE9sar\xE9e website (/heritage, /rooms, /dining, /events, /gallery, /booking, /contact).",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Target route path" }
        },
        required: ["path"]
      }
    }
  }
];
async function createConciergeHandoverTicket(input) {
  const details = String(input.details || "").trim().slice(0, 1500);
  if (details.length < 5) {
    return { ok: false, error: "Veuillez pr\xE9ciser votre demande." };
  }
  const db = getDb();
  const ticketId = `HND-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const guestName = String(input.guestName || "Visiteur").trim().slice(0, 100);
  const topic = String(input.topic || "Assistance R\xE9ception").trim().slice(0, 120);
  await db.prepare(
    `INSERT INTO concierge_handovers (ticket_id, conversation_id, guest_name, email, phone, topic, details, urgency, source, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open')`
  ).run(
    ticketId,
    String(input.conversationId || ""),
    guestName,
    String(input.email || "").trim().slice(0, 160),
    String(input.phone || "").trim().slice(0, 40),
    topic,
    details,
    String(input.urgency || "Normal"),
    String(input.source || "AI Concierge")
  );
  await createNotification({
    type: "handover",
    severity: "warning",
    title: `Demande conciergerie \xB7 ${ticketId}`,
    message: `${guestName} \u2014 ${topic}: ${details.slice(0, 90)}`,
    linkModule: "ai_concierge"
  });
  await logActivity({
    user: null,
    action: "CONCIERGE_HANDOVER_CREATED",
    entityType: "handover",
    entityId: ticketId,
    details: `${guestName}: ${topic}`,
    ip: input.ip
  });
  return { ok: true, ticketId };
}
async function executeCesareeTool(name, args, ctx) {
  const db = getDb();
  const settings = await getHotelSettings();
  if (name === "search_accommodations") {
    const minGuests = Number(args.guests || 1);
    const rows = await db.prepare(
      `SELECT rt.*,
          (SELECT COUNT(*) FROM rooms r WHERE r.room_type_slug = rt.slug AND r.is_blocked = 0 AND r.status = 'Available') as available_now
         FROM room_types rt
         WHERE rt.is_active = 1 AND rt.max_guests >= ?
         ORDER BY rt.sort_order ASC`
    ).all(minGuests);
    const mapped = rows.map((r) => ({
      slug: String(r.slug),
      name: pickLocalized(r, "name", ctx.locale),
      subtitle: pickLocalized(r, "subtitle", ctx.locale),
      basePrice: Number(r.base_price || 0),
      rateConfirmed: Boolean(r.rate_confirmed),
      maxGuests: Number(r.max_guests || 2),
      beds: pickLocalized(r, "beds", ctx.locale),
      imageUrl: String(r.image_url || ""),
      availableNow: Number(r.available_now || 0)
    }));
    ctx.artifacts.accommodations = mapped;
    return { currency: settings.currency, rooms: mapped };
  }
  if (name === "check_availability_and_quote") {
    const today = getAlgiersToday();
    const checkIn = String(args.checkIn || addDays(today, 1));
    const checkOut = String(args.checkOut || addDays(checkIn, 2));
    const requestedSlug = String(args.roomSlug || "").trim();
    const roomTypes = await db.prepare(`SELECT * FROM room_types WHERE is_active = 1 ORDER BY sort_order ASC`).all();
    const chosen = roomTypes.find((r) => r.slug === requestedSlug) || roomTypes.find((r) => `${r.slug} ${r.name_fr} ${r.name_en}`.toLowerCase().includes(requestedSlug.toLowerCase())) || roomTypes[0];
    if (!chosen) return { error: "Aucune chambre configur\xE9e." };
    const quote = await calculateStayQuote({
      roomSlug: chosen.slug,
      checkIn,
      checkOut,
      promoCode: String(args.promoCode || "")
    });
    ctx.artifacts.quote = {
      roomSlug: chosen.slug,
      roomName: pickLocalized(chosen, "name", ctx.locale),
      checkIn,
      checkOut,
      nights: quote.nights,
      totalAmount: quote.totalAmount,
      currency: quote.currency,
      rateConfirmed: quote.rateConfirmed,
      availableCount: quote.availableCount
    };
    ctx.artifacts.uiActions.push({
      type: "prepare_booking",
      bookingDraft: { roomSlug: chosen.slug, checkIn, checkOut }
    });
    return { room: pickLocalized(chosen, "name", ctx.locale), checkIn, checkOut, ...quote };
  }
  if (name === "get_dining_and_events") {
    const [diningRows, eventRows] = await Promise.all([
      db.prepare(`SELECT * FROM dining_venues WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
      db.prepare(`SELECT * FROM event_spaces WHERE is_active = 1 ORDER BY sort_order ASC`).all()
    ]);
    ctx.artifacts.dining = diningRows.map((d) => ({
      id: String(d.id),
      name: pickLocalized(d, "name", ctx.locale),
      venueType: String(d.venue_type),
      hours: pickLocalized(d, "hours", ctx.locale),
      hoursConfirmed: Boolean(d.hours_confirmed),
      imageUrl: String(d.image_url)
    }));
    ctx.artifacts.events = eventRows.map((e) => ({
      id: String(e.id),
      name: pickLocalized(e, "name", ctx.locale),
      capacityNote: pickLocalized(e, "capacity_note", ctx.locale),
      imageUrl: String(e.image_url)
    }));
    return { dining: ctx.artifacts.dining, events: ctx.artifacts.events };
  }
  if (name === "get_location_and_heritage") {
    ctx.artifacts.mapPreview = true;
    return {
      address: settings.address[ctx.locale],
      coordinates: settings.coordinates,
      landmarks: VERIFIED_CHERCHELL_PLACES.map((p) => ({
        name: p.name[ctx.locale],
        description: p.description[ctx.locale]
      }))
    };
  }
  if (name === "get_booking_status") {
    const res = await verifyAndGetBookingStatus({
      reference: String(args.reference || ""),
      requireContact: false
    });
    return res;
  }
  if (name === "navigate_site") {
    const allowed = ["/", "/heritage", "/rooms", "/dining", "/events", "/gallery", "/booking", "/contact", "/policies"];
    const target = String(args.path || "/");
    const safePath = allowed.includes(target) || target.startsWith("/rooms/") ? target : "/";
    ctx.artifacts.uiActions.push({ type: "navigate", path: safePath });
    return { navigatedTo: safePath };
  }
  return { error: `Outil inconnu: ${name}` };
}

// server/routes/ai.ts
var aiRouter = createAsyncRouter();
var ipRateBuckets = /* @__PURE__ */ new Map();
function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) return xff.split(",")[0].trim();
  return req.ip || req.socket?.remoteAddress || "unknown";
}
function checkRateLimit(ip, maxPerMin) {
  const now = Date.now();
  const cutoff = now - 6e4;
  const hits = (ipRateBuckets.get(ip) || []).filter((t) => t > cutoff);
  if (hits.length >= maxPerMin) {
    ipRateBuckets.set(ip, hits);
    return false;
  }
  hits.push(now);
  ipRateBuckets.set(ip, hits);
  return true;
}
function detectGuestLanguage(text, fallback) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return fallback;
  if (/[\u0600-\u06FF]/.test(trimmed)) return "ar";
  const lower = trimmed.toLowerCase();
  if (/[éèêëàâçùûîïôœ]/.test(lower) || /\b(bonjour|bonsoir|merci|chambre|chambres|tarif|prix|disponible|réserver|restaurant|salon|thé|événement|histoire|cherchell|combien|adresse)\b/.test(lower)) {
    return "fr";
  }
  if (/\b(hello|hi|good morning|thanks|room|rooms|price|rates|available|availability|book|booking|restaurant|cafe|event|conference|heritage|history|where|directions)\b/.test(lower)) {
    return "en";
  }
  return fallback;
}
function writeSse(res, event, data) {
  res.write(`event: ${event}
`);
  res.write(`data: ${JSON.stringify(data)}

`);
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function runCloudLlmChat(messages, onDelta) {
  const apiKey = String(process.env.DEEPSEEK_API_KEY || "").trim();
  const model = String(process.env.DEEPSEEK_MODEL || "deepseek-chat").trim();
  const baseUrl = String(process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/+$/, "");
  const endpoint = baseUrl.endsWith("/chat/completions") ? baseUrl : `${baseUrl}/chat/completions`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: 800,
      stream: true,
      tools: CESAREE_LLM_TOOLS,
      tool_choice: "auto"
    }),
    signal: AbortSignal.timeout(28e3)
  });
  if (!response.ok || !response.body) {
    throw new Error(`LLM upstream error ${response.status}`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  const toolMap = /* @__PURE__ */ new Map();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const payloadStr = line.slice(5).trim();
      if (payloadStr === "[DONE]") continue;
      let parsed;
      try {
        parsed = JSON.parse(payloadStr);
      } catch {
        continue;
      }
      const delta = parsed?.choices?.[0]?.delta;
      if (!delta) continue;
      if (typeof delta.content === "string" && delta.content) {
        content += delta.content;
        onDelta(delta.content);
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = typeof tc.index === "number" ? tc.index : 0;
          const cur = toolMap.get(idx) ?? {
            id: "",
            type: "function",
            function: { name: "", arguments: "" }
          };
          if (tc.id) cur.id = tc.id;
          if (tc.function?.name) cur.function.name += tc.function.name;
          if (tc.function?.arguments) cur.function.arguments += tc.function.arguments;
          toolMap.set(idx, cur);
        }
      }
    }
  }
  const tool_calls = Array.from(toolMap.entries()).sort((a, b) => a[0] - b[0]).map(([, v]) => v).filter((v) => v.function.name);
  return { content, tool_calls };
}
async function runGroundedFallbackConcierge(message, locale, conversationId, artifacts, ip) {
  const lower = message.toLowerCase();
  const toolsUsed = [];
  const settings = await getHotelSettings();
  const refMatch = message.match(/\b(CS-\d{6}-\d{4})\b/i);
  if (refMatch) {
    toolsUsed.push("get_booking_status");
    const lookup = await executeCesareeTool("get_booking_status", { reference: refMatch[1] }, { locale, conversationId, artifacts, ip });
    if (lookup.ok && lookup.booking) {
      const b = lookup.booking;
      if (locale === "ar") {
        return {
          toolsUsed,
          text: `\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u062D\u062C\u0632\u0643\u0645 \u0628\u0627\u0644\u0645\u0631\u062C\u0639 **${b.reference}**.

- **\u0627\u0644\u063A\u0631\u0641\u0629:** ${b.roomName.ar}
- **\u0627\u0644\u062A\u0648\u0627\u0631\u064A\u062E:** \u0645\u0646 ${b.checkIn} \u0625\u0644\u0649 ${b.checkOut} (${b.nights} \u0644\u064A\u0627\u0644\u064D)
- **\u0627\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629:** ${b.status}

\u0644\u0623\u064A \u062A\u0639\u062F\u064A\u0644 \u0623\u0648 \u0627\u0633\u062A\u0641\u0633\u0627\u0631 \u0625\u0636\u0627\u0641\u064A\u060C \u064A\u0645\u0643\u0646\u0643\u0645 \u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0639 \u0645\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644.`
        };
      }
      if (locale === "en") {
        return {
          toolsUsed,
          text: `Your reservation **${b.reference}** has been located.

- **Accommodation:** ${b.roomName.en}
- **Dates:** ${b.checkIn} to ${b.checkOut} (${b.nights} night(s))
- **Current status:** ${b.status}

You may also manage or cancel your request directly on the Booking page.`
        };
      }
      return {
        toolsUsed,
        text: `Votre r\xE9servation **${b.reference}** a bien \xE9t\xE9 retrouv\xE9e.

- **Cat\xE9gorie :** ${b.roomName.fr}
- **S\xE9jour :** du ${b.checkIn} au ${b.checkOut} (${b.nights} nuit(s))
- **Statut actuel :** ${b.status}

Vous pouvez consulter, ajuster ou annuler votre demande depuis la page R\xE9servation.`
      };
    }
  }
  if (/disponib|availab|week-end|weekend|réserv|reserv|book|tarif|prix|price|rate|حجز|توفر|سعر|ثمن|عطلة/.test(lower)) {
    const today = getAlgiersToday();
    const dateMatches = message.match(/\d{4}-\d{2}-\d{2}/g);
    const checkIn = dateMatches?.[0] && dateMatches[0] >= today ? dateMatches[0] : addDays(today, 1);
    const checkOut = dateMatches?.[1] && dateMatches[1] > checkIn ? dateMatches[1] : addDays(checkIn, 2);
    toolsUsed.push("search_accommodations", "check_availability_and_quote");
    const [accRes, quoteRes] = await Promise.all([
      executeCesareeTool("search_accommodations", {}, { locale, conversationId, artifacts, ip }),
      executeCesareeTool("check_availability_and_quote", { checkIn, checkOut }, { locale, conversationId, artifacts, ip })
    ]);
    const rateNoteFr = quoteRes.rateConfirmed ? `${Number(quoteRes.totalAmount).toLocaleString("fr-FR")} ${quoteRes.currency} TTC` : `${Number(quoteRes.totalAmount).toLocaleString("fr-FR")} ${quoteRes.currency} (estimation indicative, confirm\xE9e par la direction)`;
    if (locale === "ar") {
      return {
        toolsUsed,
        text: `\u062A\u062D\u0642\u0642\u062A \u0645\u0646 \u0627\u0644\u062A\u0648\u0641\u0631 \u0627\u0644\u0641\u0648\u0631\u064A \u0641\u064A **\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A** \u0644\u0644\u0641\u062A\u0631\u0629 \u0645\u0646 **${checkIn}** \u0625\u0644\u0649 **${checkOut}** (${quoteRes.nights} \u0644\u064A\u0627\u0644\u064D).

\u062A\u062A\u0648\u0641\u0631 \u0644\u062F\u064A\u0646\u0627 **${accRes.rooms.length} \u0641\u0626\u0627\u062A \u0645\u0646 \u0627\u0644\u063A\u0631\u0641** \u0628\u0645\u0627 \u0641\u064A \u0630\u0644\u0643 **${quoteRes.room}** (${quoteRes.availableCount} \u063A\u0631\u0641\u0629 \u0645\u062A\u0627\u062D\u0629 \u062D\u0627\u0644\u064A\u0627\u064B). \u064A\u062A\u0645 \u0627\u0644\u0633\u062F\u0627\u062F \u0641\u064A \u0645\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0639\u0646\u062F \u0627\u0644\u0648\u0635\u0648\u0644. \u064A\u0645\u0643\u0646\u0643\u0645 \u0627\u0633\u062A\u0643\u0645\u0627\u0644 \u0627\u0644\u062D\u062C\u0632 \u0645\u0628\u0627\u0634\u0631\u0629 \u0639\u0628\u0631 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0623\u062F\u0646\u0627\u0647.`
      };
    }
    if (locale === "en") {
      return {
        toolsUsed,
        text: `I checked live availability at **H\xF4tel C\xE9sar\xE9e** from **${checkIn}** to **${checkOut}** (${quoteRes.nights} nights).

**${quoteRes.room}** currently shows **${quoteRes.availableCount} room(s) available**, with an indicative stay estimate of **${Number(quoteRes.totalAmount).toLocaleString("en-US")} ${quoteRes.currency}** (final tariff confirmed by hotel management; settlement on arrival at reception).

Select a room card below or open the Reservation desk to adjust dates and confirm your stay.`
      };
    }
    return {
      toolsUsed,
      text: `J\u2019ai v\xE9rifi\xE9 la disponibilit\xE9 en direct \xE0 l\u2019**H\xF4tel C\xE9sar\xE9e** du **${checkIn}** au **${checkOut}** (${quoteRes.nights} nuits).

La cat\xE9gorie **${quoteRes.room}** dispose actuellement de **${quoteRes.availableCount} chambre(s) disponible(s)**, pour un montant de **${rateNoteFr}**. Le r\xE8glement s\u2019effectue \xE0 la r\xE9ception lors de l\u2019arriv\xE9e.

Vous pouvez comparer nos cat\xE9gories ci-dessous ou ouvrir le moteur de r\xE9servation pour personnaliser vos dates.`
    };
  }
  if (/chambre|suite|lit|balcon|room|bed|balcony|غرفة|غرف|سرير|شرفة/.test(lower)) {
    toolsUsed.push("search_accommodations");
    const res = await executeCesareeTool("search_accommodations", {}, { locale, conversationId, artifacts, ip });
    const list = res.rooms.map((r) => `- **${r.name}** (${r.beds}, jusqu\u2019\xE0 ${r.maxGuests} pers.)`).join("\n");
    if (locale === "ar") {
      return {
        toolsUsed,
        text: `\u064A\u0636\u0645 **\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A** \u063A\u0631\u0641\u0627\u064B \u0623\u064F\u0639\u064A\u062F \u062A\u062C\u062F\u064A\u062F\u0647\u0627 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u0639\u0627\u0645 2024\u060C \u0648\u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0637\u0627\u0628\u0639 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A \u0648\u0627\u0644\u0631\u0627\u062D\u0629 \u0627\u0644\u0645\u0639\u0627\u0635\u0631\u0629:

${res.rooms.map((r) => `- **${r.name}** (${r.beds})`).join("\n")}

\u0627\u0646\u0642\u0631 \u0639\u0644\u0649 \u0623\u064A \u0641\u0626\u0629 \u0623\u062F\u0646\u0627\u0647 \u0644\u0627\u0633\u062A\u0639\u0631\u0627\u0636 \u0627\u0644\u0635\u0648\u0631 \u0648\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062A\u0648\u0641\u0631.`
      };
    }
    if (locale === "en") {
      return {
        toolsUsed,
        text: `**H\xF4tel C\xE9sar\xE9e** offers four distinct accommodation categories fully renewed in 2024:

${res.rooms.map((r) => `- **${r.name}** \u2014 ${r.beds} (up to ${r.maxGuests} guests)`).join("\n")}

Explore the live room cards below for photographs and real-time availability.`
      };
    }
    return {
      toolsUsed,
      text: `L\u2019**H\xF4tel C\xE9sar\xE9e** propose quatre cat\xE9gories d\u2019h\xE9bergement enti\xE8rement r\xE9habilit\xE9es en 2024 :

${list}

D\xE9couvrez les fiches d\xE9taill\xE9es ci-dessous ou acc\xE9dez \xE0 la page Chambres pour v\xE9rifier vos dates.`
    };
  }
  if (/restaur|table|dîner|diner|déjeuner|café|thé|menu|événement|event|conférence|réunion|séminaire|banquet|dining|tea|meeting|مطعم|مقهى|شاي|مؤتمر|فعالية|اجتماع/.test(lower)) {
    toolsUsed.push("get_dining_and_events");
    await executeCesareeTool("get_dining_and_events", {}, { locale, conversationId, artifacts, ip });
    if (locale === "ar") {
      return {
        toolsUsed,
        text: `\u064A\u0633\u062A\u0642\u0628\u0644 **\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A** \u0636\u064A\u0648\u0641\u0647 \u0641\u064A **\u0645\u0637\u0639\u0645 \u0633\u064A\u0632\u0627\u0631\u064A** \u0630\u064A \u0627\u0644\u0623\u0631\u0636\u064A\u0629 \u0627\u0644\u0631\u062E\u0627\u0645\u064A\u0629 \u0648\u0627\u0644\u0645\u0642\u0627\u0639\u062F \u0627\u0644\u0645\u062E\u0645\u0644\u064A\u0629\u060C \u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 **\u0627\u0644\u0645\u0642\u0647\u0649 \u0648\u0635\u0627\u0644\u0648\u0646 \u0627\u0644\u0634\u0627\u064A**\u060C \u0643\u0645\u0627 \u064A\u0648\u0641\u0631 \u0641\u0636\u0627\u0621\u0627\u062A \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u062A\u0647\u064A\u0626\u0629 \u0644\u0627\u0633\u062A\u0636\u0627\u0641\u0629 \u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639\u0627\u062A \u0648\u0627\u0644\u0645\u0624\u062A\u0645\u0631\u0627\u062A \u0648\u062D\u0641\u0644\u0627\u062A \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u062E\u0627\u0635\u0629.

\u062A\u064F\u0624\u0643\u062F \u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u062E\u062F\u0645\u0629 \u0648\u0627\u0644\u0642\u0648\u0627\u0626\u0645 \u0648\u0633\u0639\u0629 \u0627\u0644\u0642\u0627\u0639\u0627\u062A \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0646 \u0637\u0631\u0641 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0639\u0628\u0631 \u0635\u0641\u062D\u0629 \u0627\u0644\u0645\u0637\u0639\u0645 \u0623\u0648 \u0635\u0641\u062D\u0629 \u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0627\u062A.`
      };
    }
    if (locale === "en") {
      return {
        toolsUsed,
        text: `**H\xF4tel C\xE9sar\xE9e** welcomes guests at **Le Restaurant C\xE9sar\xE9e** (our white-marble dining hall) and **Le Caf\xE9 & Salon de Th\xE9**, alongside configurable spaces for executive meetings, cultural seminars, and private receptions.

Opening hours, seasonal menus, and exact event capacities are maintained directly by hotel management via our CMS \u2014 you may submit a tailored dining or event inquiry directly online.`
      };
    }
    return {
      toolsUsed,
      text: `L\u2019**H\xF4tel C\xE9sar\xE9e** r\xE9unit **Le Restaurant C\xE9sar\xE9e** (salle lumineuse en marbre blanc et velours ocre), **Le Caf\xE9 & Salon de Th\xE9**, ainsi que des espaces d\xE9di\xE9s aux **conf\xE9rences, r\xE9unions et r\xE9ceptions priv\xE9es**.

Les horaires de service, cartes saisonni\xE8res et capacit\xE9s exactes sont administr\xE9s directement par la direction afin de garantir leur exactitude. Vous pouvez adresser une demande d\xE9di\xE9e depuis nos pages Table & Caf\xE9 ou \xC9v\xE9nements.`
    };
  }
  if (/histoire|patrimoine|1910|2024|cherchell|musée|phare|romain|adresse|carte|où|location|map|direction|heritage|history|تاريخ|شرشال|متحف|منارة|موقع|عنوان|خريطة/.test(lower)) {
    toolsUsed.push("get_location_and_heritage");
    await executeCesareeTool("get_location_and_heritage", {}, { locale, conversationId, artifacts, ip });
    if (locale === "ar") {
      return {
        toolsUsed,
        text: `\u064A\u0642\u0639 **\u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A** \u0641\u064A **${settings.address.ar}** \u0628\u0642\u0644\u0628 \u0645\u062F\u064A\u0646\u0629 \u0634\u0631\u0634\u0627\u0644 (\u0642\u064A\u0635\u0631\u064A\u0629 \u0627\u0644\u0645\u0648\u0631\u064A\u0637\u0627\u0646\u064A\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629).

\u064A\u0639\u0648\u062F \u0625\u0631\u062B\u0647 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0625\u0644\u0649 \u0645\u0637\u0644\u0639 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0639\u0634\u0631\u064A\u0646 (\u062D\u0648\u0627\u0644\u064A \u0639\u0627\u0645 1910)\u060C \u0648\u0642\u062F \u0623\u064F\u0639\u064A\u062F \u0627\u0641\u062A\u062A\u0627\u062D\u0647 \u0641\u064A **\u0633\u0628\u062A\u0645\u0628\u0631 2024** \u0628\u0639\u062F \u062A\u0631\u0645\u064A\u0645 \u0634\u0627\u0645\u0644. \u064A\u062C\u0627\u0648\u0631 \u0627\u0644\u0641\u0646\u062F\u0642 \u0645\u0639\u0627\u0644\u0645 \u0628\u0627\u0631\u0632\u0629 \u0645\u062B\u0644 \u0627\u0644\u0633\u0627\u062D\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0648\u0627\u0644\u0645\u062A\u062D\u0641 \u0627\u0644\u0639\u0645\u0648\u0645\u064A \u0627\u0644\u0648\u0637\u0646\u064A \u0648\u0645\u0646\u0627\u0631\u0629 \u0634\u0631\u0634\u0627\u0644 \u0648\u0627\u0644\u0645\u0633\u0631\u062D \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A.

\u064A\u0645\u0643\u0646\u0643\u0645 \u0627\u0633\u062A\u0643\u0634\u0627\u0641 \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u062A\u0641\u0627\u0639\u0644\u064A \u0623\u062F\u0646\u0627\u0647.`
      };
    }
    if (locale === "en") {
      return {
        toolsUsed,
        text: `**H\xF4tel C\xE9sar\xE9e** stands at **${settings.address.en}** in the historic heart of Cherchell (ancient Caesarea of Mauretania).

Rooted in an early 20th-century architectural legacy (circa 1910), the landmark reopened in **September 2024** after a full restoration. From the hotel, guests are positioned right beside Martyrs Square (Roman Square), the National Public Museum of Cherchell, the Roman Theatre, and overlooking the Cherchell Lighthouse.

Inspect our interactive map below or visit the Heritage chronicle.`
      };
    }
    return {
      toolsUsed,
      text: `L\u2019**H\xF4tel C\xE9sar\xE9e** se situe **${settings.address.fr}**, au c\u0153ur historique de Cherchell \u2014 l\u2019antique *C\xE9sar\xE9e de Maur\xE9tanie*.

H\xE9ritier d\u2019une architecture du d\xE9but du XXe si\xE8cle (vers 1910), l\u2019\xE9tablissement a rouvert ses portes en **septembre 2024** apr\xE8s une r\xE9habilitation compl\xE8te respectueuse de sa fa\xE7ade \xE0 arcades. Il constitue un point de d\xE9part privil\xE9gi\xE9 pour d\xE9couvrir la Place Romaine, le Mus\xE9e Public National de Cherchell, le Th\xE9\xE2tre Romain, les Thermes de l\u2019Ouest et le Phare de Cherchell.`
    };
  }
  toolsUsed.push("search_accommodations");
  await executeCesareeTool("search_accommodations", {}, { locale, conversationId, artifacts, ip });
  if (locale === "ar") {
    return {
      toolsUsed,
      text: `\u0645\u0631\u062D\u0628\u0627\u064B \u0628\u0643\u0645 \u0641\u064A **\u0643\u0648\u0646\u0633\u064A\u0631\u062C \u0641\u0646\u062F\u0642 \u0633\u064A\u0632\u0627\u0631\u064A \u2014 \u0634\u0631\u0634\u0627\u0644**.

\u064A\u0633\u0639\u062F\u0646\u064A \u0645\u0633\u0627\u0639\u062F\u062A\u0643\u0645 \u0641\u064A:
- \u0627\u0633\u062A\u0643\u0634\u0627\u0641 **\u0627\u0644\u063A\u0631\u0641 \u0648\u0627\u0644\u062A\u0648\u0641\u0631 \u0627\u0644\u0641\u0648\u0631\u064A**
- \u0627\u0644\u0627\u0633\u062A\u0639\u0644\u0627\u0645 \u0639\u0646 **\u0627\u0644\u0645\u0637\u0639\u0645 \u0648\u0635\u0627\u0644\u0648\u0646 \u0627\u0644\u0634\u0627\u064A** \u0623\u0648 **\u062A\u0646\u0638\u064A\u0645 \u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0627\u062A**
- \u0627\u0643\u062A\u0634\u0627\u0641 **\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0641\u0646\u062F\u0642 \u0648\u0645\u0639\u0627\u0644\u0645 \u0634\u0631\u0634\u0627\u0644**
- \u0645\u062A\u0627\u0628\u0639\u0629 \u062D\u062C\u0632 \u0642\u0627\u0626\u0645 \u0639\u0628\u0631 \u0627\u0644\u0645\u0631\u062C\u0639 (**CS-...**)

\u0643\u064A\u0641 \u064A\u0645\u0643\u0646\u0646\u064A \u0645\u0631\u0627\u0641\u0642\u0629 \u0625\u0642\u0627\u0645\u062A\u0643\u0645 \u0627\u0644\u064A\u0648\u0645\u061F`
    };
  }
  if (locale === "en") {
    return {
      toolsUsed,
      text: `Welcome to the **H\xF4tel C\xE9sar\xE9e Concierge** in Cherchell.

I can assist you with:
- Exploring our **renovated rooms & live availability**
- **Le Restaurant C\xE9sar\xE9e**, **Caf\xE9 & Salon de Th\xE9**, and **private events**
- Our **architectural heritage** and verified **Cherchell landmarks**
- Checking an existing reservation by its **CS-...** reference

How may I assist your stay today?`
    };
  }
  return {
    toolsUsed,
    text: `Bienvenue \xE0 la **Conciergerie de l\u2019H\xF4tel C\xE9sar\xE9e** \xE0 Cherchell.

Je peux vous accompagner pour :
- D\xE9couvrir nos **chambres et v\xE9rifier les disponibilit\xE9s en direct**
- Vous renseigner sur **Le Restaurant C\xE9sar\xE9e**, le **Salon de Th\xE9** et les **\xE9v\xE9nements**
- Explorer **l\u2019histoire de la maison** et les sites culturels de **Cherchell**
- Suivre une r\xE9servation existante gr\xE2ce \xE0 votre r\xE9f\xE9rence (**CS-...**)

Comment puis-je vous aider aujourd\u2019hui ?`
  };
}
aiRouter.get("/health", async (_req, res) => {
  const settings = await getAiSettings();
  res.json({
    ok: true,
    enabled: settings.enabled,
    voiceEnabled: settings.voiceEnabled,
    publicConfig: buildPublicAiConfig(settings)
  });
});
aiRouter.post("/chat", async (req, res) => {
  const startedAt = Date.now();
  const settings = await getAiSettings();
  if (!settings.enabled) {
    res.status(503).json({ ok: false, error: "La conciergerie est temporairement mise en pause." });
    return;
  }
  const ip = getClientIp(req);
  if (!checkRateLimit(ip, settings.rateLimitPerMinute)) {
    res.status(429).json({ ok: false, error: "Trop de messages envoy\xE9s. Veuillez patienter un instant." });
    return;
  }
  const body = req.body ?? {};
  const rawMessage = String(body.message || "").trim().slice(0, 1200);
  if (!rawMessage) {
    res.status(400).json({ ok: false, error: "Message vide." });
    return;
  }
  const requestedLocale = body.locale === "ar" || body.locale === "en" ? body.locale : "fr";
  const effectiveLocale = detectGuestLanguage(rawMessage, requestedLocale);
  const modality = body.modality === "voice" ? "voice" : "text";
  const wantsStream = body.stream !== false;
  const conversationId = typeof body.conversationId === "string" && /^cs_ai_[a-zA-Z0-9_-]{8,48}$/.test(body.conversationId) ? body.conversationId : generateAiConversationId();
  if (wantsStream) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    writeSse(res, "meta", { conversationId, locale: effectiveLocale });
  }
  const artifacts = createEmptyArtifacts();
  const toolsUsed = [];
  let assistantText = "";
  let providerMode = "grounded";
  try {
    const health = getAiEngineHealth();
    if (health.deepseekConfigured) {
      providerMode = "cloud_llm";
      const liveKnowledge = await buildLiveHotelKnowledgeContext(effectiveLocale);
      const history = Array.isArray(body.history) ? body.history.slice(-10).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").map((m) => ({ role: m.role, content: m.content.slice(0, 1e3) })) : [];
      const messages = [
        {
          role: "system",
          content: [
            settings.systemInstructions,
            modality === "voice" ? "MODE VOCAL : R\xE9pondez en 2 \xE0 3 phrases naturelles et fluides, sans tableaux ni markdown lourd." : "MODE \xC9CRIT : R\xE9pondez avec \xE9l\xE9gance, clart\xE9 et concision en markdown l\xE9ger.",
            "--- DONN\xC9ES V\xC9RIFI\xC9ES EN DIRECT (H\xD4TEL C\xC9SAR\xC9E) ---",
            liveKnowledge
          ].join("\n\n")
        },
        ...history,
        { role: "user", content: rawMessage }
      ];
      for (let round = 0; round < 3; round++) {
        const result = await runCloudLlmChat(messages, (chunk) => {
          if (wantsStream) writeSse(res, "delta", { text: chunk });
        });
        if (result.tool_calls.length === 0) {
          assistantText = (assistantText ? `${assistantText}

${result.content}` : result.content).trim();
          break;
        }
        messages.push({ role: "assistant", content: result.content || "", tool_calls: result.tool_calls });
        for (const tc of result.tool_calls) {
          const fnName = tc.function.name;
          toolsUsed.push(fnName);
          let parsedArgs = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments || "{}");
          } catch {
            parsedArgs = {};
          }
          const out = await executeCesareeTool(fnName, parsedArgs, {
            locale: effectiveLocale,
            conversationId,
            artifacts,
            ip
          });
          if (wantsStream) writeSse(res, "artifacts", artifacts);
          messages.push({
            role: "tool",
            tool_call_id: tc.id || fnName,
            content: JSON.stringify(out)
          });
        }
      }
    } else {
      const grounded = await runGroundedFallbackConcierge(
        rawMessage,
        effectiveLocale,
        conversationId,
        artifacts,
        ip
      );
      assistantText = grounded.text;
      toolsUsed.push(...grounded.toolsUsed);
      if (wantsStream) {
        writeSse(res, "artifacts", artifacts);
        const tokens = assistantText.match(/\S+\s*/g) || [assistantText];
        for (let i = 0; i < tokens.length; i += 3) {
          const piece = tokens.slice(i, i + 3).join("");
          writeSse(res, "delta", { text: piece });
          await sleep(18);
        }
      }
    }
    const responseMs = Date.now() - startedAt;
    await recordAiInteraction({
      conversationId,
      modality,
      language: effectiveLocale,
      providerMode,
      userMessage: rawMessage,
      assistantMessage: assistantText,
      toolsUsed,
      responseMs
    });
    if (wantsStream) {
      writeSse(res, "done", {
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts
      });
      res.end();
    } else {
      res.json({
        ok: true,
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts
      });
    }
  } catch (err) {
    console.error("[cesaree-ai] fallback triggered after error:", err?.message || err);
    const grounded = await runGroundedFallbackConcierge(
      rawMessage,
      effectiveLocale,
      conversationId,
      artifacts,
      ip
    );
    assistantText = grounded.text;
    if (wantsStream) {
      writeSse(res, "artifacts", artifacts);
      writeSse(res, "delta", { text: assistantText });
      writeSse(res, "done", {
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts
      });
      res.end();
    } else {
      res.json({
        ok: true,
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts
      });
    }
  }
});
aiRouter.post("/handover", async (req, res) => {
  const b = req.body ?? {};
  const result = await createConciergeHandoverTicket({
    conversationId: String(b.conversationId || ""),
    guestName: String(b.guestName || "Visiteur"),
    email: String(b.email || ""),
    phone: String(b.phone || ""),
    topic: String(b.topic || "Assistance R\xE9ception"),
    details: String(b.details || ""),
    urgency: String(b.urgency || "Normal"),
    source: String(b.source || "AI Concierge"),
    ip: getClientIp(req)
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(201).json(result);
});
aiRouter.post("/voice-log", async (req, res) => {
  const b = req.body ?? {};
  const locale = b.locale === "ar" || b.locale === "en" ? b.locale : "fr";
  await recordAiInteraction({
    conversationId: String(b.conversationId || generateAiConversationId()),
    modality: "voice",
    language: locale,
    providerMode: String(b.provider || "voice"),
    userMessage: String(b.userText || ""),
    assistantMessage: String(b.assistantText || ""),
    responseMs: Number(b.responseMs || 0)
  });
  res.json({ ok: true });
});

// server/routes/conciergeLive.ts
import { GoogleGenAI } from "@google/genai";
var conciergeLiveRouter = createAsyncRouter();
var tokenHits = /* @__PURE__ */ new Map();
var toolHits = /* @__PURE__ */ new Map();
var handoverHits = /* @__PURE__ */ new Map();
var DEFAULT_FALLBACK_LIVE_MODEL = "gemini-2.5-flash-native-audio-preview-12-2025";
var MODEL_CACHE_TTL_MS = 10 * 60 * 1e3;
var discoveredModelsCache = /* @__PURE__ */ new Map();
function rankLiveModel(id) {
  const m = id.toLowerCase();
  if (m === "gemini-2.5-flash-native-audio-preview-12-2025") return 100;
  if (m === "gemini-4-live") return 98;
  if (m === "gemini-3.1-flash-live-preview") return 95;
  if (m.includes("2.5-flash-native-audio-preview")) return 90;
  if (m.includes("native-audio") && !m.includes("thinking")) return 85;
  if (m.includes("native-audio")) return 80;
  if (m.includes("3.1") && m.includes("live")) return 75;
  if (m.includes("live") && !m.includes("2.0")) return 70;
  if (m.includes("live")) return 60;
  return 40;
}
async function fetchBidiModelsForVersion(apiKey, version) {
  try {
    const url = `https://generativelanguage.googleapis.com/${encodeURIComponent(version)}/models?key=${encodeURIComponent(apiKey)}&pageSize=100`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) return [];
    const data = await resp.json().catch(() => ({}));
    const list = Array.isArray(data?.models) ? data.models : [];
    return list.filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("bidiGenerateContent")).map((m) => String(m.name || "").replace(/^models\//, "").trim()).filter(Boolean);
  } catch {
    return [];
  }
}
async function discoverSupportedLiveModels(apiKey, apiVersion) {
  const cacheKey = `${apiVersion}:${apiKey.slice(-8)}`;
  const cached = discoveredModelsCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < MODEL_CACHE_TTL_MS) {
    return cached.models;
  }
  let models = await fetchBidiModelsForVersion(apiKey, apiVersion);
  if (models.length === 0 && apiVersion !== "v1beta") {
    models = await fetchBidiModelsForVersion(apiKey, "v1beta");
  }
  const uniqueSorted = Array.from(new Set(models)).sort((a, b) => {
    const diff = rankLiveModel(b) - rankLiveModel(a);
    return diff !== 0 ? diff : b.localeCompare(a);
  });
  if (uniqueSorted.length > 0) {
    discoveredModelsCache.set(cacheKey, { fetchedAt: Date.now(), models: uniqueSorted });
  }
  return uniqueSorted;
}
async function resolveLiveModelForKey(apiKey, apiVersion, excludeModels) {
  const envModel = cleanEnv(process.env.GEMINI_LIVE_MODEL).replace(/^models\//, "");
  const excluded = new Set(excludeModels.map((m) => m.replace(/^models\//, "").toLowerCase()));
  const discovered = await discoverSupportedLiveModels(apiKey, apiVersion);
  if (discovered.length > 0) {
    if (envModel && !excluded.has(envModel.toLowerCase())) {
      const exact = discovered.find((m) => m.toLowerCase() === envModel.toLowerCase());
      if (exact) {
        return { model: exact, availableModels: discovered };
      }
      console.warn("[cesaree-voice] Configured GEMINI_LIVE_MODEL is not in key bidiGenerateContent catalog; auto-selecting supported model.", {
        configured: envModel,
        available: discovered
      });
    }
    const nextCandidate = discovered.find((m) => !excluded.has(m.toLowerCase())) || discovered[0];
    return { model: nextCandidate, availableModels: discovered };
  }
  const staticFallbacks = [
    envModel && envModel !== "gemini-4-live" && envModel !== "gemini-2.0-flash-live-001" ? envModel : "",
    DEFAULT_FALLBACK_LIVE_MODEL,
    "gemini-3.1-flash-live-preview",
    "gemini-2.5-flash-native-audio-preview-09-2025"
  ].filter(Boolean);
  const chosen = staticFallbacks.find((m) => !excluded.has(m.toLowerCase())) || DEFAULT_FALLBACK_LIVE_MODEL;
  return { model: chosen, availableModels: staticFallbacks };
}
var ALLOWED_VOICE_TOOLS = /* @__PURE__ */ new Set([
  "search_accommodations",
  "check_availability_and_quote",
  "get_dining_and_events",
  "get_location_and_heritage",
  "get_booking_status",
  "navigate_site",
  "request_human_assistance"
]);
function cleanEnv(raw) {
  return String(raw || "").trim().replace(/^["']|["']$/g, "").trim();
}
function getClientIp2(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}
function checkBucket(store, ip, maxHits, windowMs) {
  const now = Date.now();
  const cutoff = now - windowMs;
  if (store.size > 2e3) {
    for (const [k, list] of store.entries()) {
      const valid = list.filter((ts) => ts > cutoff);
      if (valid.length === 0) store.delete(k);
      else store.set(k, valid);
    }
  }
  const recent = (store.get(ip) || []).filter((ts) => ts > cutoff);
  if (recent.length >= maxHits) {
    const retryAfterSeconds = Math.max(2, Math.ceil((recent[0] + windowMs - now) / 1e3));
    store.set(ip, recent);
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  store.set(ip, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}
conciergeLiveRouter.post("/live-token", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  const aiSettings = await getAiSettings();
  if (!aiSettings.enabled || !aiSettings.voiceEnabled) {
    res.status(503).json({
      error: "La conciergerie vocale est momentan\xE9ment mise en pause par la direction.",
      code: "VOICE_DISABLED"
    });
    return;
  }
  const locale = req.body?.locale === "ar" || req.body?.locale === "en" ? req.body.locale : "fr";
  const conversationId = typeof req.body?.conversationId === "string" && /^cs_ai_[a-zA-Z0-9_-]{8,48}$/.test(req.body.conversationId) ? req.body.conversationId : generateAiConversationId();
  if (aiSettings.voiceProvider === "browser_speech") {
    res.json({
      provider: "browser_speech",
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages
    });
    return;
  }
  const ip = getClientIp2(req);
  const limit = checkBucket(tokenHits, ip, 15, 60 * 60 * 1e3);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSeconds));
    res.status(429).json({
      error: "Trop de sessions vocales demand\xE9es. Veuillez patienter avant de r\xE9essayer.",
      code: "RATE_LIMITED",
      retryAfterSeconds: limit.retryAfterSeconds
    });
    return;
  }
  const apiKey = cleanEnv(process.env.GEMINI_API_KEY) || cleanEnv(process.env.GOOGLE_API_KEY);
  const strictRealtime = aiSettings.voiceProvider === "gemini_live";
  if (!apiKey || apiKey.length < 10 || apiKey.includes("REPLACE_WITH")) {
    console.warn("[cesaree-voice /api/live-token] GEMINI_API_KEY is not configured in server environment.");
    if (strictRealtime) {
      res.status(503).json({
        error: "La conciergerie vocale en direct n\u2019est pas encore configur\xE9e sur ce serveur.",
        code: "MISSING_API_KEY",
        conversationId
      });
      return;
    }
    res.json({
      provider: "browser_speech",
      fallbackReason: "MISSING_API_KEY",
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages
    });
    return;
  }
  const apiVersion = cleanEnv(process.env.GEMINI_LIVE_API_VERSION) || "v1alpha";
  const excludeModels = Array.isArray(req.body?.excludeModels) ? req.body.excludeModels.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 6) : [];
  const { model: liveModel, availableModels } = await resolveLiveModelForKey(apiKey, apiVersion, excludeModels);
  const expireTime = new Date(Date.now() + 15 * 60 * 1e3).toISOString();
  const newSessionExpireTime = new Date(Date.now() + 60 * 1e3).toISOString();
  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion } });
    const authToken = await ai.authTokens.create({
      config: { uses: 1, expireTime, newSessionExpireTime }
    });
    if (!authToken?.name) {
      console.warn("[cesaree-voice /api/live-token] Empty ephemeral token returned.", { apiVersion, liveModel });
      if (strictRealtime) {
        res.status(502).json({
          error: "Impossible d\u2019initialiser la session audio en direct.",
          code: "TOKEN_EMPTY",
          conversationId
        });
        return;
      }
      res.json({
        provider: "browser_speech",
        fallbackReason: "TOKEN_EMPTY",
        conversationId,
        speechRate: aiSettings.speechRate,
        voiceLanguages: aiSettings.voiceLanguages
      });
      return;
    }
    const liveKnowledge = await buildLiveHotelKnowledgeContext(locale);
    const recentSummary = Array.isArray(req.body?.history) ? req.body.history.slice(-6).filter((m) => m && typeof m.content === "string" && m.content.trim()).map((m) => `${m.role === "assistant" ? "Concierge" : "Visiteur"}: ${m.content.trim().slice(0, 240)}`).join("\n") : "";
    const pathname = typeof req.body?.pathname === "string" && req.body.pathname.startsWith("/") ? req.body.pathname.slice(0, 80) : "/";
    const preferredLangNote = locale === "ar" ? "Langue actuelle du site : arabe (r\xE9pondez naturellement en arabe ou en darja alg\xE9rienne, et adaptez-vous si le visiteur change de langue)." : locale === "en" ? "Current site language: English (respond naturally in English, and seamlessly switch if the guest speaks French or Arabic)." : "Langue actuelle du site : fran\xE7ais (r\xE9pondez naturellement en fran\xE7ais, et passez en arabe, darja ou anglais si le visiteur change de langue).";
    const systemInstruction = [
      "Vous \xEAtes la Conciergerie Vocale de l\u2019H\xF4tel C\xE9sar\xE9e \xE0 Cherchell, Alg\xE9rie (devise officielle : \xAB Histoire et Culture \xBB).",
      "Parlez avec \xE9l\xE9gance, chaleur, calme et concision (2 \xE0 3 phrases fluides par r\xE9ponse, sans markdown ni listes r\xE9cit\xE9es m\xE9caniquement).",
      "Ne mentionnez jamais de fournisseur d\u2019intelligence artificielle tiers.",
      preferredLangNote,
      `Page actuellement consult\xE9e par le visiteur : ${pathname}`,
      "Utilisez les outils disponibles pour v\xE9rifier les disponibilit\xE9s en direct (`check_availability_and_quote`), pr\xE9senter les chambres (`search_accommodations`), consulter le restaurant/les \xE9v\xE9nements (`get_dining_and_events`), localiser Cherchell (`get_location_and_heritage`), v\xE9rifier un dossier (`get_booking_status`), guider le visiteur vers une page (`navigate_site`), ou alerter la r\xE9ception (`request_human_assistance`).",
      "Ne citez que des informations v\xE9rifi\xE9es issues du contexte ou des r\xE9ponses d\u2019outils. N\u2019inventez jamais de tarifs, horaires, capacit\xE9s ou distances.",
      recentSummary ? `HISTORIQUE R\xC9CENT (\xE0 poursuivre naturellement) :
${recentSummary}` : "",
      "--- DONN\xC9ES V\xC9RIFI\xC9ES EN DIRECT (H\xD4TEL C\xC9SAR\xC9E) ---",
      liveKnowledge
    ].filter(Boolean).join("\n\n");
    res.json({
      provider: "realtime_audio",
      token: authToken.name,
      apiVersion,
      model: liveModel,
      fallbackAllowed: !strictRealtime,
      hasAlternateModels: availableModels.some(
        (m) => m.toLowerCase() !== liveModel.toLowerCase() && !excludeModels.some((ex) => ex.toLowerCase() === m.toLowerCase())
      ),
      voiceName: aiSettings.voiceName,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages,
      expiresAt: expireTime,
      conversationId,
      systemInstruction
    });
  } catch (err) {
    const status = Number(err?.status || err?.code || 0);
    const reasonCode = status === 401 || status === 403 ? "TOKEN_AUTH_FAILED" : "TOKEN_CREATE_FAILED";
    console.warn("[cesaree-voice /api/live-token] Realtime token error:", {
      apiVersion,
      liveModel,
      status: status || "unknown",
      code: reasonCode,
      message: err?.message || String(err)
    });
    if (strictRealtime) {
      res.status(503).json({
        error: "Impossible de d\xE9marrer la session vocale en direct actuellement. Veuillez r\xE9essayer ou utiliser le chat.",
        code: reasonCode,
        conversationId
      });
      return;
    }
    res.json({
      provider: "browser_speech",
      fallbackReason: reasonCode,
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages
    });
  }
});
conciergeLiveRouter.post("/concierge/tool", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  const aiSettings = await getAiSettings();
  if (!aiSettings.enabled || !aiSettings.voiceEnabled) {
    res.status(503).json({ ok: false, error: "Conciergerie vocale indisponible." });
    return;
  }
  const name = String(req.body?.name || "").trim();
  if (!ALLOWED_VOICE_TOOLS.has(name)) {
    res.status(400).json({ ok: false, error: "Outil non autoris\xE9." });
    return;
  }
  const ip = getClientIp2(req);
  const limit = checkBucket(toolHits, ip, 30, 6e4);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSeconds));
    res.status(429).json({ ok: false, error: "Trop de requ\xEAtes. Veuillez patienter un instant." });
    return;
  }
  const locale = req.body?.locale === "ar" || req.body?.locale === "en" ? req.body.locale : "fr";
  const conversationId = typeof req.body?.conversationId === "string" && /^cs_ai_[a-zA-Z0-9_-]{8,48}$/.test(req.body.conversationId) ? req.body.conversationId : generateAiConversationId();
  const args = req.body?.args && typeof req.body.args === "object" ? req.body.args : {};
  if (name === "request_human_assistance") {
    const hLimit = checkBucket(handoverHits, ip, 6, 15 * 6e4);
    if (!hLimit.allowed) {
      res.setHeader("Retry-After", String(hLimit.retryAfterSeconds));
      res.status(429).json({ ok: false, error: "Trop de demandes envoy\xE9es \xE0 la r\xE9ception." });
      return;
    }
    const created = await createConciergeHandoverTicket({
      conversationId,
      guestName: String(args.guestName || "Visiteur vocal"),
      email: String(args.email || ""),
      phone: String(args.phone || ""),
      topic: String(args.topic || "Demande vocale"),
      details: String(args.details || ""),
      urgency: "Normal",
      source: "Voice Concierge",
      ip
    });
    if (created.ok && created.ticketId) {
      await linkAiHandoverSubmission(conversationId, created.ticketId);
    }
    res.json({ ok: created.ok, result: created });
    return;
  }
  const artifacts = createEmptyArtifacts();
  const result = await executeCesareeTool(name, args, {
    locale,
    conversationId,
    artifacts,
    ip
  });
  res.json({ ok: true, result, artifacts });
});

// server/routes/aiAdmin.ts
var aiAdminRouter = createAsyncRouter();
aiAdminRouter.get("/overview", requirePermission("ai.view"), async (_req, res) => {
  const db = getDb();
  const [settings, convStats, openHandovers, recentConversations] = await Promise.all([
    getAiSettings(),
    db.prepare(
      `SELECT
          COUNT(*) as total_conversations,
          COALESCE(SUM(message_count), 0) as total_messages,
          SUM(CASE WHEN mode IN ('voice', 'hybrid') THEN 1 ELSE 0 END) as voice_sessions,
          SUM(CASE WHEN booking_initiated = 1 THEN 1 ELSE 0 END) as bookings_assisted,
          COALESCE(AVG(NULLIF(avg_response_ms, 0)), 0) as avg_ms
         FROM ai_conversations`
    ).get(),
    db.prepare(`SELECT COUNT(*) as c FROM concierge_handovers WHERE status = 'Open'`).get(),
    db.prepare(`SELECT * FROM ai_conversations ORDER BY updated_at DESC LIMIT 30`).all()
  ]);
  res.json({
    settings,
    health: getAiEngineHealth(),
    metrics: {
      totalConversations: Number(convStats?.total_conversations || 0),
      totalMessages: Number(convStats?.total_messages || 0),
      voiceSessions: Number(convStats?.voice_sessions || 0),
      bookingsAssisted: Number(convStats?.bookings_assisted || 0),
      avgResponseMs: Math.round(Number(convStats?.avg_ms || 0)),
      openHandovers: Number(openHandovers?.c || 0)
    },
    recentConversations
  });
});
aiAdminRouter.put("/settings", requirePermission("ai.manage"), async (req, res) => {
  const updated = await saveAiSettings(req.body ?? {});
  await logActivity({
    user: req.user,
    action: "AI_SETTINGS_UPDATED",
    entityType: "ai_config",
    details: "Configuration de la conciergerie IA mise \xE0 jour",
    ip: req.ip
  });
  res.json({ ok: true, settings: updated });
});
aiAdminRouter.get("/faqs", requirePermission("ai.view"), async (_req, res) => {
  const db = getDb();
  const faqs = await db.prepare(`SELECT * FROM ai_faqs ORDER BY sort_order ASC, id ASC`).all();
  res.json({ faqs });
});
aiAdminRouter.post("/faqs", requirePermission("ai.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.question_fr || !b.answer_fr) {
    res.status(400).json({ error: "Question et r\xE9ponse (FR) requises." });
    return;
  }
  const info = await db.prepare(
    `INSERT INTO ai_faqs (category, question_fr, question_en, question_ar, answer_fr, answer_en, answer_ar, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    String(b.category || "G\xE9n\xE9ral"),
    String(b.question_fr),
    String(b.question_en || b.question_fr),
    String(b.question_ar || b.question_fr),
    String(b.answer_fr),
    String(b.answer_en || b.answer_fr),
    String(b.answer_ar || b.answer_fr),
    Number(b.sort_order || 10)
  );
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
aiAdminRouter.delete("/faqs/:id", requirePermission("ai.manage"), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM ai_faqs WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});
aiAdminRouter.get("/conversations/:id", requirePermission("ai.view"), async (req, res) => {
  const db = getDb();
  const messages = await db.prepare(`SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY id ASC`).all(String(req.params.id));
  res.json({ messages });
});
aiAdminRouter.get("/handovers", requirePermission("ai.view"), async (_req, res) => {
  const db = getDb();
  const handovers = await db.prepare(`SELECT * FROM concierge_handovers ORDER BY created_at DESC LIMIT 80`).all();
  res.json({ handovers });
});
aiAdminRouter.patch("/handovers/:id", requirePermission("ai.manage"), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  await db.prepare(
    `UPDATE concierge_handovers SET status = COALESCE(?, status), staff_notes = COALESCE(?, staff_notes), updated_at = datetime('now') WHERE id = ?`
  ).run(b.status ?? null, b.staff_notes ?? null, Number(req.params.id));
  res.json({ ok: true });
});

// server/routes/adminCopilot.ts
var adminCopilotRouter = createAsyncRouter();
async function gatherExecutiveSnapshot() {
  const db = getDb();
  const today = getAlgiersToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [rooms, pendingRes, arrivals, departures, inHouse, dirtyRooms, unpaid, openEvents, openInq, revenue] = await Promise.all([
    db.prepare(
      `SELECT COUNT(*) as total,
            SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END) as occupied,
            SUM(CASE WHEN is_blocked = 1 OR status IN ('Maintenance','Out of Service') THEN 1 ELSE 0 END) as blocked
           FROM rooms`
    ).get(),
    db.prepare(
      `SELECT r.reference, r.check_in, r.check_out, r.total_amount, g.full_name, rt.name_fr
           FROM reservations r JOIN guests g ON g.id = r.guest_id JOIN room_types rt ON rt.slug = r.room_type_slug
           WHERE r.status = 'Pending' ORDER BY r.check_in ASC LIMIT 8`
    ).all(),
    db.prepare(
      `SELECT r.reference, g.full_name, rm.room_number
           FROM reservations r JOIN guests g ON g.id = r.guest_id LEFT JOIN rooms rm ON rm.id = r.room_id
           WHERE r.check_in = ? AND r.status IN ('Pending','Confirmed')`
    ).all(today),
    db.prepare(
      `SELECT r.reference, g.full_name, rm.room_number
           FROM reservations r JOIN guests g ON g.id = r.guest_id LEFT JOIN rooms rm ON rm.id = r.room_id
           WHERE r.check_out = ? AND r.status = 'Checked In'`
    ).all(today),
    db.prepare(`SELECT COUNT(*) as c FROM reservations WHERE status = 'Checked In'`).get(),
    db.prepare(`SELECT room_number, floor, housekeeping_status FROM rooms WHERE housekeeping_status != 'Clean' ORDER BY floor, room_number`).all(),
    db.prepare(
      `SELECT r.reference, g.full_name, (r.total_amount - r.paid_amount) as balance
           FROM reservations r JOIN guests g ON g.id = r.guest_id
           WHERE r.status IN ('Confirmed','Checked In','Checked Out') AND r.payment_status != 'Paid'
           ORDER BY balance DESC LIMIT 6`
    ).all(),
    db.prepare(`SELECT reference, contact_name, event_type, event_date, estimated_guests FROM event_inquiries WHERE status IN ('New','In Review') LIMIT 6`).all(),
    db.prepare(`SELECT COUNT(*) as c FROM inquiries WHERE status = 'New'`).get(),
    db.prepare(
      `SELECT COALESCE(SUM(CASE WHEN type != 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) -
                  COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as net
           FROM payments WHERE date(created_at) >= ?`
    ).get(monthStart)
  ]);
  return {
    today,
    totalRooms: Number(rooms?.total || 0),
    occupiedRooms: Number(rooms?.occupied || 0),
    blockedRooms: Number(rooms?.blocked || 0),
    inHouse: Number(inHouse?.c || 0),
    pendingRes,
    arrivals,
    departures,
    dirtyRooms,
    unpaid,
    openEvents,
    openInquiries: Number(openInq?.c || 0),
    monthlyNetRevenue: Math.max(0, Number(revenue?.net || 0))
  };
}
adminCopilotRouter.post("/", requirePermission("dashboard.view"), async (req, res) => {
  const prompt = String(req.body?.message || "").trim().slice(0, 800);
  if (!prompt) {
    res.status(400).json({ error: "Question requise." });
    return;
  }
  const snap = await gatherExecutiveSnapshot();
  const settings = await getHotelSettings();
  const lower = prompt.toLowerCase();
  const occPct = snap.totalRooms > 0 ? Math.round(snap.occupiedRooms / snap.totalRooms * 100) : 0;
  let reply = "";
  let suggestedModule = null;
  if (/ménage|propre|dirty|housekeeping|gouvernante|maintenance|bloqué/.test(lower)) {
    suggestedModule = "housekeeping";
    if (snap.dirtyRooms.length === 0 && snap.blockedRooms === 0) {
      reply = `Toutes les **${snap.totalRooms} chambres** sont actuellement propres et op\xE9rationnelles. Aucune chambre n\u2019est bloqu\xE9e en maintenance.`;
    } else {
      const list = snap.dirtyRooms.map((r) => `Ch. ${r.room_number} (${r.housekeeping_status})`).join(", ");
      reply = `\xC9tat gouvernante au **${snap.today}** :

- **Chambres \xE0 traiter (${snap.dirtyRooms.length}) :** ${list || "Aucune"}
- **Chambres en maintenance / bloqu\xE9es :** ${snap.blockedRooms}

Vous pouvez ouvrir le module Gouvernante pour valider la remise en \xE9tat.`;
    }
  } else if (/événement|event|conférence|séminaire|réception|banquet/.test(lower)) {
    suggestedModule = "dining_events";
    if (snap.openEvents.length === 0) {
      reply = `Aucune nouvelle demande d\u2019\xE9v\xE9nement en attente d\u2019\xE9tude aujourd\u2019hui.`;
    } else {
      const lines = snap.openEvents.map(
        (e) => `- **${e.reference}** \xB7 ${e.contact_name} \u2014 ${e.event_type} (${e.event_date || "date \xE0 d\xE9finir"}, ~${e.estimated_guests} pers.)`
      );
      reply = `**${snap.openEvents.length} dossier(s) \xE9v\xE9nementiel(s)** en cours d\u2019\xE9tude :

${lines.join("\n")}`;
    }
  } else if (/finance|recette|revenu|impayé|paiement|solde|caisse/.test(lower)) {
    suggestedModule = "finance";
    const unpaidLines = snap.unpaid.length > 0 ? snap.unpaid.map((u) => `- **${u.reference}** (${u.full_name}) : reste **${Math.round(u.balance).toLocaleString("fr-FR")} ${settings.currency}**`).join("\n") : "Aucun solde impay\xE9 sur les dossiers confirm\xE9s ou en cours.";
    reply = `Point financier du mois en cours :

- **Recettes nettes encaiss\xE9es :** **${Math.round(snap.monthlyNetRevenue).toLocaleString("fr-FR")} ${settings.currency}**

**Dossiers avec solde ouvert :**
${unpaidLines}`;
  } else if (/attente|pending|réservation|arrivée|départ|frontdesk/.test(lower)) {
    suggestedModule = "reservations";
    const pLines = snap.pendingRes.length > 0 ? snap.pendingRes.map((p) => `- **${p.reference}** \xB7 ${p.full_name} \u2014 ${p.name_fr} (${p.check_in} \u2192 ${p.check_out})`).join("\n") : "Aucune r\xE9servation en attente de confirmation.";
    reply = `Mouvements & r\xE9servations au **${snap.today}** :

- **Arriv\xE9es du jour :** ${snap.arrivals.length}
- **D\xE9parts du jour :** ${snap.departures.length}
- **Clients en chambre :** ${snap.inHouse}

**En attente de validation (${snap.pendingRes.length}) :**
${pLines}`;
  } else {
    suggestedModule = "dashboard";
    reply = [
      `**Briefing Ex\xE9cutif \u2014 H\xF4tel C\xE9sar\xE9e (${snap.today})**`,
      "",
      `- **Occupation actuelle :** ${occPct}% (${snap.occupiedRooms} / ${snap.totalRooms} chambres \xB7 ${snap.blockedRooms} bloqu\xE9e(s))`,
      `- **R\xE9ception :** ${snap.arrivals.length} arriv\xE9e(s) \xB7 ${snap.departures.length} d\xE9part(s) \xB7 ${snap.pendingRes.length} r\xE9servation(s) en attente`,
      `- **Gouvernante :** ${snap.dirtyRooms.length} chambre(s) \xE0 nettoyer / inspecter`,
      `- **Commercial :** ${snap.openEvents.length} demande(s) d\u2019\xE9v\xE9nement \xB7 ${snap.openInquiries} message(s) client non lu(s)`,
      `- **Recettes nettes (mois) :** **${Math.round(snap.monthlyNetRevenue).toLocaleString("fr-FR")} ${settings.currency}**`
    ].join("\n");
  }
  res.json({
    ok: true,
    reply,
    suggestedModule,
    snapshot: {
      occupancyPercent: occPct,
      pendingCount: snap.pendingRes.length,
      dirtyRoomsCount: snap.dirtyRooms.length,
      openEventsCount: snap.openEvents.length
    }
  });
});

// server/app.ts
var initPromise = null;
function ensureAppInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await initDb();
      await seedInitialData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
function createApp() {
  void ensureAppInitialized().catch((err) => {
    console.error("[H\xF4tel C\xE9sar\xE9e DB] Warm-up initialization failed:", err);
  });
  const app2 = express2();
  app2.set("trust proxy", 1);
  app2.disable("x-powered-by");
  app2.use(express2.json({ limit: "12mb" }));
  app2.use("/api", (_req, _res, next) => {
    ensureAppInitialized().then(() => next()).catch(next);
  });
  app2.use("/api/admin", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Vary", "Cookie");
    next();
  });
  app2.use(["/api/ai", "/api/live-token"], (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    next();
  });
  const uploadsDir = process.env.VERCEL ? path3.join("/tmp", "cesaree-hotel-uploads") : path3.resolve(process.cwd(), "public", "uploads");
  try {
    if (!fs3.existsSync(uploadsDir)) {
      fs3.mkdirSync(uploadsDir, { recursive: true });
    }
    app2.use("/uploads", express2.static(uploadsDir));
  } catch (dirErr) {
    console.warn("[H\xF4tel C\xE9sar\xE9e] Could not initialize uploads dir:", dirErr);
  }
  app2.get("/sitemap.xml", async (req, res, next) => {
    try {
      await ensureAppInitialized();
      const db = getDb();
      const rooms = await db.prepare(`SELECT slug, updated_at FROM room_types WHERE is_active = 1`).all();
      const host = `${req.protocol}://${req.get("host") || "hotel-cesaree.dz"}`;
      const staticPaths = ["/", "/heritage", "/rooms", "/dining", "/events", "/gallery", "/booking", "/contact", "/policies"];
      const urls = [
        ...staticPaths.map((p) => `<url><loc>${host}${p}</loc><changefreq>weekly</changefreq></url>`),
        ...rooms.map((r) => `<url><loc>${host}/rooms/${r.slug}</loc><changefreq>weekly</changefreq></url>`)
      ];
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.send(
        `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`
      );
    } catch (err) {
      next(err);
    }
  });
  app2.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      ok: true,
      property: "H\xF4tel C\xE9sar\xE9e",
      motto: "Histoire et Culture",
      location: "Cherchell, Wilaya de Tipasa, Algeria",
      timezone: "Africa/Algiers",
      database: getDbStatus()
    });
  });
  app2.get("/api/weather", async (req, res) => {
    const forceRefresh = req.query.refresh === "1";
    try {
      const data = await fetchCherchellWeather(forceRefresh);
      res.setHeader("Cache-Control", forceRefresh ? "no-store" : "public, max-age=300");
      res.json(data);
    } catch {
      const cached = getCachedCherchellWeather();
      if (cached) {
        res.setHeader("Cache-Control", "public, max-age=60");
        res.json(cached);
        return;
      }
      res.status(503).json({ error: "M\xE9t\xE9o de Cherchell temporairement indisponible." });
    }
  });
  app2.use("/api/public", publicRouter);
  app2.use("/api/ai", aiRouter);
  app2.use("/api", conciergeLiveRouter);
  app2.use("/api/admin/ai/copilot", adminCopilotRouter);
  app2.use("/api/admin/ai", aiAdminRouter);
  app2.use("/api/admin", operationsRouter);
  app2.use("/api/admin", businessRouter);
  app2.use(
    (err, _req, res, _next) => {
      console.error("[H\xF4tel C\xE9sar\xE9e API Error]", err?.stack || err?.message || err);
      const status = Number(err?.status) || 500;
      const safeMessage = status >= 500 && process.env.VERCEL ? "Une erreur serveur inattendue est survenue." : err?.message || "Erreur interne du serveur";
      res.status(status).json({ ok: false, error: safeMessage });
    }
  );
  return app2;
}

// <stdin>
var app = createApp();
var stdin_default = app;
export {
  stdin_default as default
};
