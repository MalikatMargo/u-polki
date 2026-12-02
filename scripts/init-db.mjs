import { existsSync } from 'node:fs';
import { openDatabase } from '../lib/server/database.ts';

for (const file of ['.env.local', '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const database = openDatabase();
console.log(`База SQLite готова: ${database.location()}`);
database.close();
