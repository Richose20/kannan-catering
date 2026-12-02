import type { Request, Response, NextFunction } from 'express';
import { ZodError, type ZodSchema } from 'zod';
export const body = <T>(schema: ZodSchema<T>) => (req: Request, res: Response, next: NextFunction) => {
  const r = schema.safeParse(req.body);
  if (!r.success) return res.status(400).json({ error: 'Validation failed', details: r.error.flatten().fieldErrors });
  req.body = r.data; next();
};
export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) return res.status(400).json({ error: 'Validation failed', details: err.flatten().fieldErrors });
  console.error(err); res.status(500).json({ error: 'Internal server error' });
};

/** Rejects non-numeric / out-of-range :id and :pid path params with 400 instead of a database error. */
export const intParams = (r: import('express').Router) => {
  for (const name of ['id', 'pid']) r.param(name, (req, res, next, val) => /^[1-9]\d{0,9}$/.test(val) && Number(val) <= 2147483647 ? next() : res.status(400).json({ error: 'Invalid id' }));
  return r;
};
