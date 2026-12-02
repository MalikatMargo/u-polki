import { readFile } from 'node:fs/promises';
import { createServer } from 'node:https';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    host: { type: 'string' },
    port: { type: 'string', default: '3443' },
    cert: { type: 'string' },
    key: { type: 'string' },
  },
});

const { host: hostname, cert: certificatePath, key: keyPath } = values;
const port = Number(values.port);
if (!hostname || !certificatePath || !keyPath || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Usage: npm run start:https -- --host <LAN IPv4> --cert <PEM> --key <PEM> [--port 3443]');
}

const [cert, key] = await Promise.all([readFile(certificatePath), readFile(keyPath)]);
process.env.NODE_ENV = 'production';
const { default: next } = await import('next');
const app = next({ dev: false, hostname, port });
await app.prepare();
const handle = app.getRequestHandler();

const server = createServer({ cert, key, minVersion: 'TLSv1.2' }, (request, response) => {
  request.headers['x-forwarded-proto'] = 'https';
  void handle(request, response).catch((error) => {
    console.error(error);
    if (response.headersSent) response.destroy();
    else response.writeHead(500).end('Internal Server Error');
  });
});

server.listen(port, hostname, () => console.log(`У полки · https://${hostname}:${port}`));
