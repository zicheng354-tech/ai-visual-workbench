import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS task_packs (
  id TEXT PRIMARY KEY,
  product_name TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT '',
  form_json TEXT NOT NULL,
  product_image_mime TEXT NOT NULL DEFAULT 'image/png',
  ratio TEXT NOT NULL DEFAULT '1:1',
  negative_append TEXT NOT NULL DEFAULT '',
  body_template_json TEXT NOT NULL DEFAULT '{}',
  qa_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pack_tasks (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  label TEXT NOT NULL,
  prompt TEXT NOT NULL,
  negative_prompt TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  file_name TEXT NOT NULL,
  dimensions TEXT NOT NULL,
  usage TEXT NOT NULL,
  image_url TEXT,
  error TEXT,
  sort_order INTEGER NOT NULL,
  FOREIGN KEY (pack_id) REFERENCES task_packs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_pack_tasks_pack_id ON pack_tasks(pack_id);
CREATE INDEX IF NOT EXISTS idx_task_packs_updated ON task_packs(updated_at DESC);
`;

let dbInstance: Database.Database | null = null;
let dataDirInstance: string | null = null;

/**
 * 初始化 SQLite（data/workbench.db + data/images/）。
 */
export function initDatabase(projectRoot: string, dbPathOverride?: string): Database.Database {
  if (dbInstance) return dbInstance;

  const dataDir = path.join(projectRoot, "data");
  const imagesDir = path.join(dataDir, "images");
  fs.mkdirSync(imagesDir, { recursive: true });

  const dbPath = dbPathOverride?.trim() || path.join(dataDir, "workbench.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);

  dbInstance = db;
  dataDirInstance = dataDir;
  return db;
}

export function getDatabase(): Database.Database {
  if (!dbInstance) {
    throw new Error("Database not initialized");
  }
  return dbInstance;
}

export function getImagesDir(): string {
  if (!dataDirInstance) {
    throw new Error("Database not initialized");
  }
  return path.join(dataDirInstance, "images");
}

export function getReferenceImagePath(packId: string): string {
  return path.join(getImagesDir(), packId);
}
