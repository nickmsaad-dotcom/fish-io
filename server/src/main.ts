/** Server entry point: HTTP server for static files + WebSocket game server. */

import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { join, extname } from 'path';
import { Game } from './game.js';

const PORT = parseInt(process.env['PORT'] ?? '3000', 10);
const STATIC_DIR = join(import.meta.dirname ?? '.', '../../client/dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

const game = new Game();

const server = createServer((req, res) => {
  const url = req.url === '/' ? '/index.html' : req.url ?? '/index.html';
  const filePath = join(STATIC_DIR, url);

  if (existsSync(filePath)) {
    const ext = extname(filePath);
    const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
    try {
      const content = readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': mime });
      res.end(content);
    } catch {
      res.writeHead(500);
      res.end('Internal Server Error');
    }
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

game.net.attach(server);
game.start();

server.listen(PORT, () => {
  console.log(`Fish Eat Fish server running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down...');
  game.stop();
  server.close();
  process.exit(0);
});
