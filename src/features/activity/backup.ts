import { requireNativeModule } from 'expo';

type BackupModule = { excludeAsync: (paths: string[]) => Promise<number> };

/** Keeps a database with health data, and its WAL files, out of iCloud backup. */
export async function excludeFromBackup(databasePath: string | undefined) {
  if (!databasePath) return;
  try {
    await requireNativeModule<BackupModule>('WithinBackup').excludeAsync([databasePath, `${databasePath}-wal`, `${databasePath}-shm`]);
  } catch (error) {
    // Never block the database: it is flagged again the next time the app opens it.
    console.warn('Could not exclude the database from backup.', error);
  }
}
