import { accountDeletion } from './account/deletion.ts';
import { buildApp } from './app.ts';
import { authenticator } from './auth.ts';
import { readConfig } from './config.ts';
import { openDatabase } from './database.ts';

const config = readConfig(process.env);
const warn = (message: string) => app.log.warn(message);
const app = await buildApp({
  database: openDatabase({ ...config.database, onError: error => warn(`idle database connection lost: ${(error as { code?: string }).code ?? error.name}`) }),
  authenticate: authenticator(config.authUrl),
  deleteAccount: config.adminKey ? accountDeletion({ authUrl: config.authUrl, adminKey: config.adminKey, apple: config.apple, warn }) : null,
  logger: { level: config.logLevel, base: null },
  trustProxy: config.trustProxy,
});
if (!config.adminKey) warn('SUPABASE_SECRET_KEY is not set: accounts cannot be deleted from here');

// A new version takes over while this one finishes what it has in hand.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    setTimeout(() => process.exit(1), 25_000).unref();
    void app.close().then(() => process.exit(0));
  });
}
await app.listen({ host: config.host, port: config.port });
