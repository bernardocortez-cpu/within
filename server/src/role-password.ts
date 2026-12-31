import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

/**
 * What Postgres itself keeps of a password. Supabase writes every `alter role` in the log of the database, so the
 * password must never be in the statement.
 */
export function verifier(password: string, salt = randomBytes(16), rounds = 4096) {
  const salted = pbkdf2Sync(password, salt, rounds, 32, 'sha256');
  const key = (name: string) => createHmac('sha256', salted).update(name).digest();
  const stored = createHash('sha256').update(key('Client Key')).digest('base64');
  return `SCRAM-SHA-256$${rounds}:${salt.toString('base64')}$${stored}:${key('Server Key').toString('base64')}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const password = randomBytes(32).toString('hex');
  console.log(`1. Run this in the SQL editor. It does not reveal the password:\n\nalter role within_api password '${verifier(password)}';\n`);
  console.log(`2. Put this password in DATABASE_URL, where the server runs. It is not shown again:\n\n${password}`);
}
