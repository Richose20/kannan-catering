import type { Request, Response, NextFunction } from 'express';
import { pool } from '../db/client.js';
import { STAFF_ROLES } from './rbac.js';
/* Staff must still exist and be active — so deleted (factory reset) or disabled accounts lose access immediately, not when the token expires. */
export const requireStaff = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || !(STAFF_ROLES as readonly string[]).includes(req.user.role)) return res.status(403).json({ error: 'Staff access only' });
  try {
    const { rows } = await pool.query('select active from users where id=$1', [req.user.id]);
    if (!rows[0]?.active) return res.status(401).json({ error: 'Session expired. Please log in again.' });
    next();
  } catch (e) { next(e); }
};
