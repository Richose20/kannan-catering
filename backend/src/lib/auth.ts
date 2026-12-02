import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';

export type AuthUser = { id: number; role: string };
declare global { namespace Express { interface Request { user?: AuthUser } } }

export const signAccess = (u: AuthUser) => jwt.sign(u, config.jwtSecret, { expiresIn: config.accessTtl as jwt.SignOptions['expiresIn'] });
export const newRefreshToken = () => crypto.randomBytes(48).toString('base64url');
export const hashToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
  try { req.user = jwt.verify(h.slice(7), config.jwtSecret) as AuthUser; next(); }
  catch { res.status(401).json({ error: 'Invalid or expired token' }); }
};
export const requireRole = (...roles: string[]) => (req: Request, res: Response, next: NextFunction) =>
  req.user && roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Forbidden' });
