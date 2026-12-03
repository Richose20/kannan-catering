// Reuse the existing database through the workspace pool; never migrate on startup.
export { db, pool } from '@workspace/db';
