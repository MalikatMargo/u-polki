import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const directory = mkdtempSync(join(tmpdir(), 'u-polki-test-'));
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3225'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    STAFF_ACCESS_CODE: 'demonstration-test',
    STAFF_SECOND_STORE_ACCESS_CODE: 'demonstration-north',
    DATABASE_PATH: join(directory, 'test.sqlite'),
    PUBLIC_BASE_URL: '',
  },
});

process.on('SIGTERM', () => server.kill('SIGTERM'));
process.on('SIGINT', () => server.kill('SIGINT'));
server.on('exit', (code) => {
  rmSync(directory, { recursive: true, force: true });
  process.exitCode = code ?? 0;
});
