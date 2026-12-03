import crypto from 'node:crypto';
import type express from 'express';
import rateLimit from 'express-rate-limit';
import type { AdminRole, AdminSessionPayload, CaptchaChallenge, StoredAdminUser, StoredAudienceUser } from './types';

export const ALLOWED_LANGS = new Set(['vi', 'en', 'zh', 'ja', 'ko', 'fr', 'es', 'de', 'th', 'lo', 'km', 'ru']);

export interface AuthenticatedAdminRequest extends express.Request {
  adminSession?: AdminSessionPayload;
}

const EPHEMERAL_BOOT_SECRET = crypto.randomBytes(32).toString('hex');

export function getTokenSigningSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.API_AUTH_SECRET ||
    process.env.ADMIN_PASSCODE ||
    EPHEMERAL_BOOT_SECRET
  );
}

export function getAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE || 'BTI2027Admin';
}

export function isMatchingAdminPasscode(input: string): boolean {
  const configured = process.env.ADMIN_PASSCODE;
  const candidate = String(input || '').trim();
  if (!candidate) return false;
  if (configured) {
    return timingSafeEqualStrings(candidate, configured);
  }
  // Support both BTI2027Admin and legacy BTI2026Admin in local dev when env var is not overridden
  return timingSafeEqualStrings(candidate, 'BTI2027Admin') || timingSafeEqualStrings(candidate, 'BTI2026Admin');
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string
): { valid: boolean; needsRehash: boolean } {
  if (!password || !salt || !expectedHash) {
    return { valid: false, needsRehash: false };
  }
  try {
    const computedScrypt = hashPassword(password, salt);
    const a = Buffer.from(computedScrypt, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { valid: true, needsRehash: false };
    }
  } catch {
    // Invalid hex or hash mismatch
  }
  return { valid: false, needsRehash: false };
}

export function signAdminToken(
  user: Pick<StoredAdminUser, 'id' | 'username' | 'role'>,
  ttlMs = 12 * 60 * 60 * 1000
): string {
  const now = Date.now();
  const payload: AdminSessionPayload = {
    sub: user.id,
    username: user.username,
    role: user.role,
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getTokenSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `bti_v1.${encoded}.${sig}`;
}

export function verifyAdminToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;

  // Support explicit API_AUTH_SECRET bearer header for external server automation if configured
  const explicitSecret = process.env.API_AUTH_SECRET;
  if (explicitSecret && timingSafeEqualStrings(token, explicitSecret)) {
    return {
      sub: 'api_secret_service',
      username: 'service_admin',
      role: 'SUPER_ADMIN',
      iat: Date.now(),
      exp: Date.now() + 60_000,
    };
  }

  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'bti_v1') return null;
  const [, encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getTokenSigningSecret())
    .update(encoded)
    .digest('base64url');

  if (!timingSafeEqualStrings(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp < Date.now()) {
      return null;
    }
    if (parsed.role !== 'SUPER_ADMIN' && parsed.role !== 'OPERATOR') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: express.Request): string {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

export function requireAdminAuth(minRole: AdminRole = 'OPERATOR'): express.RequestHandler {
  return (req: AuthenticatedAdminRequest, res, next) => {
    const token = extractBearerToken(req);
    const session = verifyAdminToken(token);
    if (!session) {
      return res.status(401).json({ error: 'Unauthorized: Phiên quản trị không hợp lệ hoặc đã hết hạn.' });
    }
    if (minRole === 'SUPER_ADMIN' && session.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        error: 'Thao tác này chỉ dành cho Trưởng Ban Kỹ Thuật (Super Admin).'
      });
    }
    req.adminSession = session;
    next();
  };
}

export function requireAdminOrConfiguredApiAuth(
  req: AuthenticatedAdminRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const token = extractBearerToken(req);
  const session = verifyAdminToken(token);
  if (session) {
    req.adminSession = session;
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized: Yêu cầu xác thực quyền Ban Tổ Chức.' });
}

export function securityHeadersMiddleware(
  _req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=*, geolocation=()');
  next();
}

function shouldSkipRateLimit(req: express.Request, isDev: boolean): boolean {
  if (isDev || process.env.DISABLE_RATE_LIMIT_FOR_TEST === '1') return true;
  const ip = req.ip || req.socket.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

export function createRateLimiters(isDev: boolean) {
  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => shouldSkipRateLimit(req, isDev),
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 3000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      if (shouldSkipRateLimit(req, isDev)) return true;
      return req.path.includes('/captcha') || req.path.includes('/health');
    },
    message: {
      error: 'Quá nhiều yêu cầu từ địa chỉ IP này. Vui lòng thử lại sau ít phút.'
    }
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => shouldSkipRateLimit(req, isDev),
    message: { error: 'Quá nhiều lần thử đăng nhập thất bại. Vui lòng thử lại sau 15 phút.' }
  });

  const audienceLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => shouldSkipRateLimit(req, isDev),
    message: { error: 'Quá nhiều lần gửi yêu cầu từ IP này. Vui lòng thử lại sau ít phút.' }
  });

  const audienceChatLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => shouldSkipRateLimit(req, isDev),
    message: { error: 'Bạn đang gửi tin nhắn quá nhanh. Vui lòng chờ ít giây rồi thử lại.' }
  });

  return {
    globalLimiter,
    apiLimiter,
    loginLimiter,
    audienceLimiter,
    audienceChatLimiter,
  };
}

export function sanitizeAdminUser(u: StoredAdminUser) {
  const { passwordHash, salt, activationCode, resetCode, ...safe } = u;
  return safe;
}

export function sanitizeAudienceUser(u: StoredAudienceUser) {
  const { passwordHash, salt, activationCode, resetCode, ...safe } = u;
  return safe;
}

export function generateServerAudienceUid(name: string, mssv: string, gender: string, birthYear: string): string {
  const normName = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  const cleanMssv = String(mssv || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanGender = String(gender || '1').slice(0, 1);
  const cleanBirth = String(birthYear || '2004').slice(-2);

  const seed = `${normName}_${cleanMssv}_${cleanGender}_${cleanBirth}_BTI2026`;
  const hash = crypto.createHash('sha256').update(seed).digest('hex');
  const digits = hash.replace(/\D/g, '');
  const numPart = (digits + '842917356023').slice(0, 8);
  const prefix = `${cleanBirth}${cleanGender}${cleanMssv.slice(-1) || '0'}`;
  return `${prefix}${numPart}`.slice(0, 12);
}

export class CaptchaStore {
  private readonly store = new Map<string, CaptchaChallenge>();
  private readonly maxEntries: number;

  constructor(maxEntries = 5000) {
    this.maxEntries = maxEntries;
  }

  public generate(): { captchaId: string; question: string } {
    const now = Date.now();
    for (const [id, c] of this.store.entries()) {
      if (c.expiresAt < now) this.store.delete(id);
    }
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (!oldestKey) break;
      this.store.delete(oldestKey);
    }

    const num1 = Math.floor(Math.random() * 20) + 10;
    const num2 = Math.floor(Math.random() * 15) + 1;
    const isAddition = Math.random() > 0.3;
    const answer = isAddition ? num1 + num2 : num1 - num2;
    const question = `${num1} ${isAddition ? '+' : '-'} ${num2}`;

    const captchaId = crypto.randomBytes(8).toString('hex');
    this.store.set(captchaId, {
      answer: String(answer),
      expiresAt: now + 5 * 60 * 1000,
    });
    return { captchaId, question };
  }

  public verify(captchaId: string, answer: string): boolean {
    if (!captchaId || !answer) return false;
    const item = this.store.get(captchaId);
    if (!item) return false;
    this.store.delete(captchaId);
    if (item.expiresAt < Date.now()) return false;
    return item.answer.trim().toLowerCase() === String(answer).trim().toLowerCase();
  }
}
