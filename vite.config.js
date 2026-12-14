import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import syncTopicsHandler from './api/sync-topics.js';
import quizHandler from './api/quiz.js';

const API_ROUTES = {
  '/sync-topics': syncTopicsHandler,
  '/quiz': quizHandler,
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function attachResponseHelpers(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json');
    }
    res.end(JSON.stringify(payload));
    return res;
  };
}

function createVercelApiMiddleware() {
  return async (req, res, next) => {
    try {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const normalizedPath = urlObj.pathname.replace(/\/+$/, '') || '/';
      const handler = API_ROUTES[normalizedPath];

      if (!handler) {
        attachResponseHelpers(res);
        return res.status(404).json({ error: `Unknown API endpoint: /api${normalizedPath}` });
      }

      req.query = Object.fromEntries(urlObj.searchParams.entries());
      attachResponseHelpers(res);

      if (['POST', 'PUT', 'PATCH'].includes(req.method || '')) {
        const raw = await readRawBody(req);
        if (raw.trim()) {
          try {
            req.body = JSON.parse(raw);
          } catch {
            return res.status(400).json({ error: 'Malformed JSON request body.' });
          }
        } else {
          req.body = {};
        }
      }

      return await handler(req, res);
    } catch (err) {
      return next(err);
    }
  };
}

function vercelApiPlugin() {
  return {
    name: 'local-vercel-api-middleware',
    configureServer(server) {
      server.middlewares.use('/api', createVercelApiMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api', createVercelApiMiddleware());
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), vercelApiPlugin()],
});
