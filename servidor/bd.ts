import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type BD = DatabaseSync;

export function abrirBd(archivo: string): BD {
  if (archivo !== ':memory:') mkdirSync(dirname(archivo), { recursive: true });
  const bd = new DatabaseSync(archivo);
  bd.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS anuncio (
      fuente TEXT NOT NULL,
      externo TEXT NOT NULL,
      grupo TEXT NOT NULL,
      clave TEXT NOT NULL,
      datos TEXT NOT NULL,
      publicada_inicial INTEGER,
      primera INTEGER NOT NULL,
      ultima INTEGER NOT NULL,
      cerrada INTEGER,
      PRIMARY KEY (fuente, externo)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS anuncio_clave ON anuncio (clave);
    CREATE INDEX IF NOT EXISTS anuncio_grupo ON anuncio (grupo);
    CREATE TABLE IF NOT EXISTS fuente (
      clave TEXT PRIMARY KEY,
      ultima_ok INTEGER,
      ultimo_intento INTEGER,
      fallos INTEGER NOT NULL DEFAULT 0,
      error TEXT NOT NULL DEFAULT ''
    ) STRICT;
    CREATE TABLE IF NOT EXISTS cache (
      url TEXT PRIMARY KEY,
      etag TEXT NOT NULL,
      modificado TEXT NOT NULL,
      fecha INTEGER NOT NULL,
      cuerpo BLOB NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS dato (
      clave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS analisis (
      id TEXT PRIMARY KEY,
      huella TEXT NOT NULL,
      datos TEXT NOT NULL
    ) STRICT;
    PRAGMA user_version = 2;
  `);
  return bd;
}

export function enBloque<T>(bd: BD, hacer: () => T): T {
  bd.exec('BEGIN IMMEDIATE');
  try { const r = hacer(); bd.exec('COMMIT'); return r; } catch (e) { bd.exec('ROLLBACK'); throw e; }
}
