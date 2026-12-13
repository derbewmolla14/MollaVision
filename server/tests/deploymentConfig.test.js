import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const vercelConfigPath = fileURLToPath(new URL('../../vercel.json', import.meta.url));

test('Vercel proxies API routes to the requested Render backend before applying the SPA rewrite', () => {
  const { rewrites } = JSON.parse(readFileSync(vercelConfigPath, 'utf8'));

  assert.deepEqual(rewrites[0], {
    source: '/api/(.*)',
    destination: 'https://mollavision.onrender.com/api/$1',
  });
  assert.deepEqual(rewrites[1], {
    source: '/(.*)',
    destination: '/index.html',
  });
});
