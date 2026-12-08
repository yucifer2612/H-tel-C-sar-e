import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb } from './db.ts';

export const SESSION_COOKIE_NAME = 'cs_admin_session';
export const SESSION_TTL_HOURS = 24 * 7;
const SESSION_TTL_SECONDS = SESSION_TTL_HOURS * 3600;
const SESSION_RENEWAL_INTERVAL_SECONDS = 6 * 3600;

export type StaffRole =
  | 'super_admin'
  | 'hotel_manager'
  | 'receptionist'
  | 'reservation_manager'
  | 'housekeeping_staff'
  | 'accountant'
  | 'custom';

export const ALL_PERMISSIONS = [
  'dashboard.view',
  'reservations.view',
  'reservations.manage',
  'rooms.view',
  'rooms.manage',
  'pricing.manage',
  'guests.view',
  'guests.manage',
  'checkin.manage',
  'housekeeping.view',
  'housekeeping.manage',
  'services.view',
  'services.manage',
  'events.view',
  'events.manage',
  'promotions.manage',
  'reviews.manage',
  'finance.view',
  'finance.manage',
  'reports.view',
  'staff.manage',
  'cms.manage',
  'media.manage',
  'notifications.view',
  'logs.view',
  'settings.manage',
  'ai.view',
  'ai.manage',
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const ROLE_DEFAULT_PERMISSIONS: Record<StaffRole, Permission[]> = {
  super_admin: [...ALL_PERMISSIONS],
  hotel_manager: ALL_PERMISSIONS.filter((p) => p !== 'staff.manage'),
  receptionist: [
    'dashboard.view',
    'reservations.view',
    'reservations.manage',
    'rooms.view',
    'guests.view',
    'guests.manage',
    'checkin.manage',
    'housekeeping.view',
    'services.view',
    'services.manage',
    'events.view',
    'finance.view',
    'finance.manage',
    'notifications.view',
    'ai.view',
  ],
  reservation_manager: [
    'dashboard.view',
    'reservations.view',
    'reservations.manage',
    'rooms.view',
    'pricing.manage',
    'guests.view',
    'guests.manage',
    'events.view',
    'events.manage',
    'promotions.manage',
    'reviews.manage',
    'reports.view',
    'notifications.view',
    'ai.view',
  ],
  housekeeping_staff: [
    'dashboard.view',
    'rooms.view',
    'housekeeping.view',
    'housekeeping.manage',
    'notifications.view',
  ],
  accountant: [
    'dashboard.view',
    'reservations.view',
    'guests.view',
    'finance.view',
    'finance.manage',
    'reports.view',
    'notifications.view',
    'logs.view',
  ],
  custom: ['dashboard.view', 'notifications.view'],
};

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: StaffRole;
  permissions: Permission[];
  is_active: number;
  last_login_at: string | null;
}

export interface SessionInfo {
  sid: string;
  issuedAt: string;
  expiresAt: string;
  refreshed?: boolean;
}

export type AuthFailureReason = 'missing' | 'invalid' | 'expired' | 'revoked' | 'inactive';

export interface AuthVerificationResult {
  user: AuthUser | null;
  session: SessionInfo | null;
  reason?: AuthFailureReason;
}

interface SignedSessionPayload {
  v: 2;
  sid: string;
  uid: number;
  email: string;
  role: StaffRole;
  iat: number;
  exp: number;
  pver?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionInfo?: SessionInfo;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function passwordFingerprint(passwordHash: string): string {
  return crypto.createHash('sha256').update(String(passwordHash || '')).digest('hex').slice(0, 16);
}

function getSigningKey(): Buffer {
  const explicit = (
    process.env.CESAREE_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SESSION_SECRET ||
    ''
  ).trim();

  if (explicit.length >= 16) {
    return crypto.createHash('sha256').update(`cesaree-session-v2:explicit:${explicit}`).digest();
  }

  const material = [
    'hotel-cesaree-cherchell-pms-session-signing-v2',
    process.env.VERCEL_PROJECT_ID || '',
    process.env.ADMIN_INITIAL_PASSWORD || 'Cesaree@2026!',
    process.env.STAFF_INITIAL_PASSWORD || 'CesareeStaff@2026!',
  ].join('|');

  return crypto.createHash('sha256').update(material).digest();
}

function signPayload(payload: SignedSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(`v2.${encoded}`)
    .digest('base64url');
  return `v2.${encoded}.${sig}`;
}

function verifySignedToken(
  token: string
): { ok: true; payload: SignedSessionPayload } | { ok: false; reason: 'invalid' | 'expired' } {
  const parts = String(token || '').split('.');
  if (parts.length !== 3 || parts[0] !== 'v2') {
    return { ok: false, reason: 'invalid' };
  }

  const [, encoded, sig] = parts;
  if (!encoded || !sig) return { ok: false, reason: 'invalid' };

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(`v2.${encoded}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: 'invalid' };
  }

  let payload: SignedSessionPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  if (
    !payload ||
    payload.v !== 2 ||
    typeof payload.sid !== 'string' ||
    !payload.sid ||
    typeof payload.email !== 'string' ||
    !payload.email ||
    typeof payload.exp !== 'number' ||
    typeof payload.iat !== 'number'
  ) {
    return { ok: false, reason: 'invalid' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec >= payload.exp) {
    return { ok: false, reason: 'expired' };
  }

  return { ok: true, payload };
}

export function isSecureRequest(req: Request): boolean {
  if (process.env.VERCEL) return true;
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https') return true;
  if (req.secure) return true;
  const host = String(req.headers.host || '').toLowerCase();
  const isLocalHost =
    host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]');
  return process.env.NODE_ENV === 'production' && !isLocalHost;
}

function setSessionCookie(req: Request, res: Response, token: string, maxAgeSeconds: number): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function parseCookies(header?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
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

export function resolvePermissions(role: string, permissionsJson: string): Permission[] {
  if (role === 'super_admin') return [...ALL_PERMISSIONS];
  try {
    const parsed = JSON.parse(permissionsJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((p): p is Permission =>
        (ALL_PERMISSIONS as readonly string[]).includes(p)
      );
    }
  } catch {
    // Fallback to role defaults
  }
  return ROLE_DEFAULT_PERMISSIONS[
    (role as StaffRole) in ROLE_DEFAULT_PERMISSIONS ? (role as StaffRole) : 'custom'
  ];
}

export function buildAuthUser(row: {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  permissions_json: string;
  is_active: number;
  last_login_at: string | null;
}): AuthUser {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role as StaffRole,
    permissions: resolvePermissions(row.role, row.permissions_json),
    is_active: row.is_active,
    last_login_at: row.last_login_at,
  };
}

async function issueSignedSession(
  userRow: {
    id: number;
    email: string;
    role: string;
    password_hash: string;
  },
  req: Request,
  res: Response,
  options?: { sid?: string; updateLastLogin?: boolean }
): Promise<{ token: string; session: SessionInfo }> {
  const db = getDb();
  const sid = options?.sid || crypto.randomBytes(16).toString('hex');
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + SESSION_TTL_SECONDS;
  const expiresAt = new Date(expSec * 1000).toISOString();
  const issuedAt = new Date(nowSec * 1000).toISOString();

  const payload: SignedSessionPayload = {
    v: 2,
    sid,
    uid: userRow.id,
    email: String(userRow.email).trim().toLowerCase(),
    role: userRow.role as StaffRole,
    iat: nowSec,
    exp: expSec,
    ...(db.persistent ? { pver: passwordFingerprint(userRow.password_hash) } : {}),
  };

  const token = signPayload(payload);
  const tokenHash = hashSessionToken(sid);

  try {
    await db
      .prepare(
        `INSERT INTO sessions (token_hash, user_id, expires_at, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(token_hash) DO UPDATE SET
           expires_at = excluded.expires_at,
           ip_address = excluded.ip_address,
           user_agent = excluded.user_agent`
      )
      .run(
        tokenHash,
        userRow.id,
        expiresAt,
        req.ip || '',
        String(req.headers['user-agent'] || '').slice(0, 200)
      );

    if (options?.updateLastLogin) {
      await db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(userRow.id);
    }
  } catch (err) {
    console.error('[cesaree-auth] session write failed:', err);
  }

  setSessionCookie(req, res, token, SESSION_TTL_SECONDS);
  return {
    token,
    session: { sid, issuedAt, expiresAt, refreshed: Boolean(options?.sid) },
  };
}

export async function createSession(
  userId: number,
  req: Request,
  res: Response
): Promise<{ token: string; session: SessionInfo }> {
  const db = getDb();
  const row = (await db
    .prepare(`SELECT id, email, role, password_hash FROM users WHERE id = ? LIMIT 1`)
    .get(userId)) as { id: number; email: string; role: string; password_hash: string } | undefined;

  if (!row) {
    throw new Error('Cannot create session for unknown user');
  }

  return issueSignedSession(row, req, res, { updateLastLogin: true });
}

export async function destroySession(req: Request, res: Response): Promise<void> {
  const db = getDb();
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (token) {
    const verified = verifySignedToken(token);
    if (verified.ok) {
      const { sid, exp } = verified.payload;
      try {
        await db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashSessionToken(sid));
        await db
          .prepare(`INSERT OR REPLACE INTO revoked_sessions (sid, expires_at) VALUES (?, ?)`)
          .run(sid, new Date(exp * 1000).toISOString());
      } catch (err) {
        console.error('[cesaree-auth] revoke failed:', err);
      }
    }
  }
  setSessionCookie(req, res, '', 0);
}

export async function verifySessionRequest(
  req: Request,
  res?: Response
): Promise<AuthVerificationResult> {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) {
    return { user: null, session: null, reason: 'missing' };
  }

  const verified = verifySignedToken(token);
  if (!verified.ok) {
    return { user: null, session: null, reason: verified.reason };
  }

  const { payload } = verified;
  const db = getDb();

  const revoked = await db
    .prepare(`SELECT sid FROM revoked_sessions WHERE sid = ? LIMIT 1`)
    .get(payload.sid);
  if (revoked) {
    return { user: null, session: null, reason: 'revoked' };
  }

  const userRow = (await db
    .prepare(
      `SELECT id, full_name, email, phone, password_hash, role, permissions_json, is_active, last_login_at
       FROM users
       WHERE LOWER(email) = ?
       LIMIT 1`
    )
    .get(payload.email.toLowerCase())) as any;

  if (!userRow) {
    return { user: null, session: null, reason: 'invalid' };
  }
  if (!userRow.is_active) {
    return { user: null, session: null, reason: 'inactive' };
  }
  if (db.persistent && payload.pver && payload.pver !== passwordFingerprint(userRow.password_hash)) {
    return { user: null, session: null, reason: 'revoked' };
  }

  const user = buildAuthUser(userRow);
  const nowSec = Math.floor(Date.now() / 1000);
  let session: SessionInfo = {
    sid: payload.sid,
    issuedAt: new Date(payload.iat * 1000).toISOString(),
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };

  if (res && nowSec - payload.iat >= SESSION_RENEWAL_INTERVAL_SECONDS) {
    const renewed = await issueSignedSession(userRow, req, res, { sid: payload.sid });
    session = renewed.session;
  }

  return { user, session };
}

export async function authenticateRequest(req: Request, res?: Response): Promise<AuthUser | null> {
  const result = await verifySessionRequest(req, res);
  if (result.user) {
    req.user = result.user;
    req.sessionInfo = result.session ?? undefined;
  }
  return result.user;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const result = await verifySessionRequest(req, res);
  if (!result.user) {
    const code =
      result.reason === 'expired'
        ? 'SESSION_EXPIRED'
        : result.reason === 'revoked'
          ? 'SESSION_REVOKED'
          : result.reason === 'inactive'
            ? 'ACCOUNT_DISABLED'
            : 'UNAUTHORIZED';
    res.status(401).json({
      error:
        code === 'SESSION_EXPIRED'
          ? 'Votre session a expiré. Veuillez vous reconnecter.'
          : code === 'ACCOUNT_DISABLED'
            ? 'Ce compte collaborateur est désactivé.'
            : 'Authentification requise.',
      code,
    });
    return;
  }
  req.user = result.user;
  req.sessionInfo = result.session ?? undefined;
  next();
}

export function requirePermission(...permissions: Permission[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const result = await verifySessionRequest(req, res);
    if (!result.user) {
      res.status(401).json({ error: 'Authentification requise.', code: 'UNAUTHORIZED' });
      return;
    }
    req.user = result.user;
    req.sessionInfo = result.session ?? undefined;

    if (result.user.role === 'super_admin') {
      next();
      return;
    }

    const allowed = permissions.some((p) => result.user!.permissions.includes(p));
    if (!allowed) {
      res.status(403).json({
        error: 'Vous ne disposez pas des droits nécessaires pour cette action.',
        code: 'FORBIDDEN',
      });
      return;
    }
    next();
  };
}

export async function createNotification(input: {
  type?: string;
  severity?: 'info' | 'warning' | 'urgent';
  title: string;
  message: string;
  linkModule?: string;
}): Promise<void> {
  try {
    const db = getDb();
    await db
      .prepare(
        `INSERT INTO notifications (type, severity, title, message, link_module)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        input.type || 'info',
        input.severity || 'info',
        input.title,
        input.message,
        input.linkModule || 'dashboard'
      );
  } catch (err) {
    console.error('[cesaree-notifications] insert failed:', err);
  }
}

export async function logActivity(input: {
  user?: AuthUser | null;
  action: string;
  entityType?: string;
  entityId?: string | number;
  details?: string;
  ip?: string;
}): Promise<void> {
  try {
    const db = getDb();
    await db
      .prepare(
        `INSERT INTO activity_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.user?.id ?? null,
        input.user?.full_name || 'Système',
        input.user?.role || 'system',
        input.action,
        input.entityType || '',
        String(input.entityId ?? ''),
        input.details || '',
        input.ip || ''
      );
  } catch (err) {
    console.error('[cesaree-audit] log failed:', err);
  }
}
