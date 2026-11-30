import { randomBytes } from "node:crypto";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { DatabaseSync, backup } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export async function backupDatabase({
  sourcePath = process.env.ERP_DB_PATH || path.join(ROOT, "data", "arihant-erp.sqlite"),
  backupDir = process.env.ERP_BACKUP_DIR || path.join(ROOT, "backups")
} = {}) {
  const source = path.resolve(sourcePath);
  const destinationDirectory = path.resolve(backupDir);
  if (source === destinationDirectory || destinationDirectory.startsWith(`${source}${path.sep}`)) {
    throw new Error("Backup directory must not be the database file or inside its path.");
  }
  const sourceInfo = await stat(source);
  if (!sourceInfo.isFile()) throw new Error("ERP database path must be a file.");

  await mkdir(destinationDirectory, { recursive: true, mode: 0o700 });
  const timestamp = new Date().toISOString().replace(/[-:.]/g, "");
  const destination = path.join(
    destinationDirectory,
    `arihant-erp-${timestamp}-${randomBytes(4).toString("hex")}.sqlite`
  );
  const temporary = `${destination}.partial`;
  const sourceDb = new DatabaseSync(source, { readOnly: true });

  try {
    await backup(sourceDb, temporary);
    const backupDb = new DatabaseSync(temporary);
    try {
      const journalMode = backupDb.prepare("PRAGMA journal_mode = DELETE").get().journal_mode;
      if (journalMode !== "delete") throw new Error("Could not finalize the backup as a standalone SQLite file.");
      const result = backupDb.prepare("PRAGMA integrity_check").get();
      if (result.integrity_check !== "ok") {
        throw new Error(`SQLite integrity check failed: ${result.integrity_check}`);
      }
    } finally {
      backupDb.close();
    }
    await rename(temporary, destination);
    return destination;
  } catch (error) {
    await Promise.all([
      rm(temporary, { force: true }),
      rm(`${temporary}-shm`, { force: true }),
      rm(`${temporary}-wal`, { force: true })
    ]);
    throw error;
  } finally {
    sourceDb.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const destination = await backupDatabase();
    console.log(`ERP database backup created and integrity-checked: ${destination}`);
  } catch (error) {
    console.error(`ERP database backup failed: ${error.message}`);
    process.exitCode = 1;
  }
}
