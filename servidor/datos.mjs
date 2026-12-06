import { mkdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

export function abrirBase(ruta = process.env.ECORUTA_DB) {
  const carpeta = new URL('../.local/', import.meta.url);
  if (!ruta) mkdirSync(carpeta, { recursive: true });
  const db = new DatabaseSync(ruta || fileURLToPath(new URL('ecoruta.sqlite', carpeta)));
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL');
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(readFileSync(new URL('../base-datos/esquema.sql', import.meta.url), 'utf8'));
    for (const [tabla, columna, tipo] of [
      ['route_clicks', 'center_id', 'TEXT'],
      ['route_clicks', 'created_at', 'TEXT'],
      ['surveys', 'created_at', 'TEXT'],
      ['surveys', 'ease_rating', 'INTEGER'],
    ]) {
      if (!db.prepare(`PRAGMA table_info(${tabla})`).all().some((campo) => campo.name === columna)) {
        db.exec(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${tipo}`);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    db.close();
    throw error;
  }
  return db;
}
