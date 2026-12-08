import fs from 'node:fs';
import path from 'node:path';
import { createClient as createHttpLibsqlClient, type Client, type InValue, type ResultSet } from '@libsql/client/http';

export type DbDriver = 'turso' | 'local_sqlite' | 'ephemeral_tmp' | 'initializing';

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

export interface DbStatement {
  get<T = any>(...params: any[]): Promise<T | undefined>;
  all<T = any>(...params: any[]): Promise<T[]>;
  run(...params: any[]): Promise<RunResult>;
}

export interface DbExecutor {
  prepare(sql: string): DbStatement;
  exec(sql: string): Promise<void>;
}

export interface DbClient extends DbExecutor {
  readonly driver: DbDriver;
  readonly persistent: boolean;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'cesaree-hotel-data')
  : path.resolve(process.cwd(), 'data');

export const DB_PATH = path.join(DATA_DIR, 'cesaree_hotel.db');

function normalizeParam(value: unknown): InValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value;
  if (value instanceof Uint8Array || value instanceof ArrayBuffer) return value;
  return String(value);
}

function normalizeRow(columns: string[], row: Record<string, unknown> | any): Record<string, any> {
  const out: Record<string, any> = {};
  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
    const val = row[col] !== undefined ? row[col] : row[i];
    out[col] = typeof val === 'bigint' ? Number(val) : val;
  }
  return out;
}

function normalizeResultSet(rs: ResultSet): Record<string, any>[] {
  const cols = rs.columns || [];
  return (rs.rows || []).map((r) => normalizeRow(cols, r));
}

function createTursoExecutor(
  runner: Pick<Client, 'execute' | 'executeMultiple'>
): DbExecutor {
  return {
    prepare(sql: string): DbStatement {
      return {
        async get<T = any>(...params: any[]): Promise<T | undefined> {
          const rs = await runner.execute({
            sql,
            args: params.map(normalizeParam),
          });
          if (!rs.rows || rs.rows.length === 0) return undefined;
          return normalizeRow(rs.columns || [], rs.rows[0]) as T;
        },
        async all<T = any>(...params: any[]): Promise<T[]> {
          const rs = await runner.execute({
            sql,
            args: params.map(normalizeParam),
          });
          return normalizeResultSet(rs) as T[];
        },
        async run(...params: any[]): Promise<RunResult> {
          const rs = await runner.execute({
            sql,
            args: params.map(normalizeParam),
          });
          return {
            changes: Number(rs.rowsAffected ?? 0),
            lastInsertRowid: Number(rs.lastInsertRowid ?? 0),
          };
        },
      };
    },
    async exec(sql: string): Promise<void> {
      await runner.executeMultiple(sql);
    },
  };
}

function normalizeLocalRow(row: unknown): any {
  if (!row || typeof row !== 'object') return row;
  const src = row as Record<string, unknown>;
  const out: Record<string, any> = {};
  for (const key of Object.keys(src)) {
    const val = src[key];
    out[key] = typeof val === 'bigint' ? Number(val) : val;
  }
  return out;
}

function createLocalSqliteClient(nativeDb: any, driver: DbDriver): DbClient {
  let txQueue: Promise<unknown> = Promise.resolve();

  const executor: DbExecutor = {
    prepare(sql: string): DbStatement {
      const stmt = nativeDb.prepare(sql);
      return {
        async get<T = any>(...params: any[]): Promise<T | undefined> {
          const row = stmt.get(...(params.map(normalizeParam) as any[]));
          return row === undefined ? undefined : (normalizeLocalRow(row) as T);
        },
        async all<T = any>(...params: any[]): Promise<T[]> {
          const rows = stmt.all(...(params.map(normalizeParam) as any[]));
          return rows.map(normalizeLocalRow) as T[];
        },
        async run(...params: any[]): Promise<RunResult> {
          const info = stmt.run(...(params.map(normalizeParam) as any[]));
          return {
            changes: Number(info.changes ?? 0),
            lastInsertRowid: Number(info.lastInsertRowid ?? 0),
          };
        },
      };
    },
    async exec(sql: string): Promise<void> {
      nativeDb.exec(sql);
    },
  };

  return {
    ...executor,
    driver,
    persistent: driver === 'local_sqlite',
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const runTx = async (): Promise<T> => {
        nativeDb.exec('BEGIN IMMEDIATE');
        try {
          const value = await fn(executor);
          nativeDb.exec('COMMIT');
          return value;
        } catch (err) {
          try {
            nativeDb.exec('ROLLBACK');
          } catch {
            // Already closed
          }
          throw err;
        }
      };
      const resultPromise = txQueue.then(runTx, runTx);
      txQueue = resultPromise.then(
        () => undefined,
        () => undefined
      );
      return resultPromise;
    },
  };
}

function wrapLibsqlClient(client: Client, driver: DbDriver, persistent: boolean): DbClient {
  const baseExecutor = createTursoExecutor(client);

  return {
    ...baseExecutor,
    driver,
    persistent,
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const rawTx = await client.transaction('write');
      const txExec: DbExecutor = {
        prepare(sql: string): DbStatement {
          return {
            async get<R = any>(...params: any[]): Promise<R | undefined> {
              const rs = await rawTx.execute({
                sql,
                args: params.map(normalizeParam),
              });
              if (!rs.rows || rs.rows.length === 0) return undefined;
              return normalizeRow(rs.columns || [], rs.rows[0]) as R;
            },
            async all<R = any>(...params: any[]): Promise<R[]> {
              const rs = await rawTx.execute({
                sql,
                args: params.map(normalizeParam),
              });
              return normalizeResultSet(rs) as R[];
            },
            async run(...params: any[]): Promise<RunResult> {
              const rs = await rawTx.execute({
                sql,
                args: params.map(normalizeParam),
              });
              return {
                changes: Number(rs.rowsAffected ?? 0),
                lastInsertRowid: Number(rs.lastInsertRowid ?? 0),
              };
            },
          };
        },
        async exec(sql: string): Promise<void> {
          await rawTx.executeMultiple(sql);
        },
      };

      try {
        const value = await fn(txExec);
        await rawTx.commit();
        return value;
      } catch (err) {
        try {
          await rawTx.rollback();
        } catch {
          // Already rolled back
        }
        throw err;
      } finally {
        try {
          rawTx.close();
        } catch {
          // Already closed
        }
      }
    },
  };
}

function createTursoClient(rawUrl: string, authToken: string): DbClient {
  const httpUrl = rawUrl.trim().replace(/^libsql:\/\//i, 'https://');
  const client = createHttpLibsqlClient({
    url: httpUrl,
    authToken: authToken.trim() || undefined,
  });
  return wrapLibsqlClient(client, 'turso', true);
}

let dbInstance: DbClient | null = null;
let dbInitPromise: Promise<DbClient> | null = null;
let migrationPromise: Promise<void> | null = null;

async function resolveDb(): Promise<DbClient> {
  if (dbInstance) return dbInstance;
  if (dbInitPromise) return dbInitPromise;

  dbInitPromise = (async () => {
    const tursoUrl = (process.env.TURSO_DATABASE_URL || '').trim();
    const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').trim();

    if (tursoUrl) {
      dbInstance = createTursoClient(tursoUrl, tursoToken);
      return dbInstance;
    }

    if (process.env.VERCEL) {
      console.warn(
        '[Hôtel Césarée DB] WARNING: TURSO_DATABASE_URL is not configured on Vercel. Falling back to ephemeral /tmp SQLite.'
      );
    }

    const driver: DbDriver = process.env.VERCEL ? 'ephemeral_tmp' : 'local_sqlite';
    let fileReady = false;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fileReady = true;
    } catch (dirErr) {
      console.warn('[Hôtel Césarée DB] Could not prepare data dir, using in-memory SQLite:', dirErr);
    }

    // 1. Prefer built-in node:sqlite (Node 22.13+ / Node 24) via computed specifier so bundlers do not fail on older Node runtimes
    try {
      const sqliteSpec = ['node', 'sqlite'].join(':');
      const sqliteMod: any = await import(sqliteSpec);
      const DatabaseSyncCtor = sqliteMod?.DatabaseSync;
      if (DatabaseSyncCtor) {
        const nativeDb = new DatabaseSyncCtor(fileReady ? DB_PATH : ':memory:');
        try {
          if (fileReady) nativeDb.exec('PRAGMA journal_mode = WAL;');
          nativeDb.exec('PRAGMA foreign_keys = ON;');
        } catch {
          // Ignore pragma warnings on ephemeral filesystems
        }
        dbInstance = createLocalSqliteClient(nativeDb, driver);
        return dbInstance;
      }
    } catch (sqliteErr) {
      console.warn(
        '[Hôtel Césarée DB] Built-in node:sqlite unavailable on this runtime; falling back to @libsql/client:',
        (sqliteErr as any)?.message || sqliteErr
      );
    }

    // 2. Fallback to @libsql/client (supports file: and :memory: on Node 20/22 without node:sqlite)
    const libsqlMod = await import('@libsql/client');
    const url = fileReady ? `file:${DB_PATH}` : ':memory:';
    const localClient = libsqlMod.createClient({ url });
    try {
      await localClient.execute('PRAGMA foreign_keys = ON');
    } catch {
      // Ignore pragma error if unsupported
    }
    dbInstance = wrapLibsqlClient(localClient, driver, driver === 'local_sqlite');
    return dbInstance;
  })().catch((err) => {
    dbInitPromise = null;
    throw err;
  });

  return dbInitPromise;
}

export function getDb(): DbClient {
  if (dbInstance) return dbInstance;
  const tursoUrl = (process.env.TURSO_DATABASE_URL || '').trim();
  const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').trim();
  if (tursoUrl) {
    dbInstance = createTursoClient(tursoUrl, tursoToken);
    return dbInstance;
  }
  throw new Error('Database not initialized yet — ensure initDb() is awaited before calling getDb().');
}

export function getDbStatus(): { driver: DbDriver; persistent: boolean } {
  if (!dbInstance) {
    return { driver: 'initializing', persistent: false };
  }
  return {
    driver: dbInstance.driver,
    persistent: dbInstance.persistent,
  };
}

export async function initDb(): Promise<DbClient> {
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

const SCHEMA_SQL = `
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
    beds_ar TEXT NOT NULL DEFAULT 'سرير مزدوج واحد',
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
    wing TEXT NOT NULL DEFAULT 'Façade Place Romaine',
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
    nationality TEXT NOT NULL DEFAULT 'Algérienne',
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
    topic TEXT NOT NULL DEFAULT 'Assistance Générale',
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

async function runMigrations(db: DbClient): Promise<void> {
  await db.exec(SCHEMA_SQL);
}
