import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

// Use configured JWT_SECRET or generate a cryptographically random ephemeral secret in memory
const JWT_SECRET = process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
  ? process.env.JWT_SECRET.trim()
  : crypto.randomBytes(32).toString('hex');

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: 'customer' | 'pharmacy_owner' | 'admin';
  is_active: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      email: user.email,
    },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

function extractUserFromToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { sub?: string };
    if (!decoded?.sub) return null;
    const row = db
      .prepare('SELECT id, full_name, email, phone, role, is_active FROM users WHERE id = ?')
      .get(Number(decoded.sub)) as AuthUser | undefined;
    if (!row || row.is_active !== 1) return null;
    return row;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const user = extractUserFromToken(token);
  if (!user) {
    res.status(401).json({ detail: 'Invalid or expired session token.' });
    return;
  }
  req.user = user;
  next();
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const user = extractUserFromToken(token);
    if (user) {
      req.user = user;
    }
  }
  next();
}

export function requireRole(allowedRoles: Array<'customer' | 'pharmacy_owner' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ detail: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ detail: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function writeAuditLog(
  actorUserId: number | null,
  action: string,
  targetType: string,
  targetId: number | null,
  details: Record<string, unknown>,
  ipAddress?: string
): void {
  db.prepare(`
    INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, details_json, ip_address)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actorUserId, action, targetType, targetId, JSON.stringify(details), ipAddress || 'unknown');
}
