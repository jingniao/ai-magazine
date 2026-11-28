import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename));
const PORT = Number(process.env.PORT ?? 4178);
const HOST = process.env.HOST ?? '127.0.0.1';

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT 必须是 1 到 65535 之间的整数');
}

// Exact whitelist of publicly accessible files
const PUBLIC_FILES = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/app.js', 'app.js'],
  ['/styles.css', 'styles.css'],
  ['/favicon.svg', 'favicon.svg'],
  ['/content/articles.json', 'content/articles.json'],
  ['/assets/covers/agent-permissions.svg', 'assets/covers/agent-permissions.svg'],
  ['/assets/covers/ai-moodboard.svg', 'assets/covers/ai-moodboard.svg'],
  ['/assets/covers/human-ai-editing.svg', 'assets/covers/human-ai-editing.svg'],
  ['/assets/covers/knowledge-base-boundaries.svg', 'assets/covers/knowledge-base-boundaries.svg'],
  ['/assets/covers/multimodal-context.svg', 'assets/covers/multimodal-context.svg'],
  ['/assets/covers/prompt-as-brief.svg', 'assets/covers/prompt-as-brief.svg'],
  ['/assets/covers/rag-retrieval-first.svg', 'assets/covers/rag-retrieval-first.svg'],
  ['/assets/covers/small-models-on-device.svg', 'assets/covers/small-models-on-device.svg']
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  // Only allow GET and HEAD methods
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, {
      'Allow': 'GET, HEAD',
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY'
    });
    res.end('Method Not Allowed');
    return;
  }

  let pathname;
  try {
    const parsedUrl = new URL(req.url, `http://${HOST}:${PORT}`);
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch (err) {
    console.error('URL parse error:', err);
    res.writeHead(400, {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY'
    });
    res.end('Bad Request');
    return;
  }

  const relPath = PUBLIC_FILES.get(pathname);
  if (!relPath) {
    res.writeHead(404, {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY'
    });
    res.end('Not Found');
    return;
  }

  const filePath = path.join(ROOT_DIR, relPath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      console.error(`Error reading ${relPath}:`, err);
      if (!res.headersSent) {
        res.writeHead(err.code === 'ENOENT' ? 404 : 500, {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY'
        });
      }
      res.end(err.code === 'ENOENT' ? 'Not Found' : 'Internal Server Error');
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': data.length,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-cache'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[智识志 静态预览服务器] 正在监听 http://${HOST}:${PORT}/`);
  console.log(`[公开资源模式] 仅对外提供白名单公开文件 (共 ${PUBLIC_FILES.size} 条路由)`);
});
