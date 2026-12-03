import { pool } from '../db/client.js';
/* Tiny key/value store for system flags (e.g. "factory reset done" so the env-based bootstrap admin is not re-created). */
export async function ensureFlags() { await pool.query(`create table if not exists app_flags (key text primary key, value text not null, updated_at timestamptz not null default now())`); }
export async function getFlag(key: string) { await ensureFlags(); return (await pool.query('select value from app_flags where key=$1', [key])).rows[0]?.value as string | undefined; }
export async function setFlag(key: string, value: string) { await ensureFlags(); await pool.query(`insert into app_flags (key,value) values ($1,$2) on conflict (key) do update set value=$2, updated_at=now()`, [key, value]); }
export async function clearFlag(key: string) { await ensureFlags(); await pool.query('delete from app_flags where key=$1', [key]); }
