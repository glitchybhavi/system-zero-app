import fs from 'node:fs';
import path from 'node:path';

/**
 * Reads and parses a JSON dataset from the project's public directory.
 * Cached in memory per serverless instance to avoid repeated disk reads.
 */
const cache = new Map();

export function loadPublicJson(filename) {
  if (cache.has(filename)) {
    return cache.get(filename);
  }
  const filePath = path.join(process.cwd(), 'public', filename);
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  cache.set(filename, parsed);
  return parsed;
}

export function sendMethodNotAllowed(res, allowedMethods) {
  res.setHeader('Allow', allowedMethods.join(', '));
  return res.status(405).json({
    error: `Method not allowed. Supported methods: ${allowedMethods.join(', ')}.`,
  });
}
