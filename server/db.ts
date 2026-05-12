import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'game.db');

const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS bases (
    player_id TEXT PRIMARY KEY,
    state     TEXT NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
`);

export interface BaseRow {
  player_id: string;
  state: string;
  updated_at: number;
}

export const getBase = db.prepare<[string], BaseRow>(
  'SELECT * FROM bases WHERE player_id = ?'
);

export const upsertBase = db.prepare<[string, string]>(
  `INSERT INTO bases (player_id, state, updated_at)
   VALUES (?, ?, unixepoch())
   ON CONFLICT(player_id) DO UPDATE SET
     state = excluded.state,
     updated_at = excluded.updated_at`
);

export default db;
