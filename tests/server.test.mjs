import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createServer } = require('../server.js');

async function withServer(fn) {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Web server serves index.html, shared /core modules, and blocks proxy-logic.js', async () => {
  await withServer(async (base) => {
    const htmlRes = await fetch(`${base}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /\/core\/constants\.js/);
    assert.match(html, /\/app\.js/);

    for (const file of ['constants.js', 'date.js', 'format.js', 'state.js', 'validation.js']) {
      const res = await fetch(`${base}/core/${file}`);
      assert.equal(res.status, 200, `Expected /core/${file} to be 200`);
    }

    const blocked = await fetch(`${base}/core/proxy-logic.js`);
    assert.equal(blocked.status, 404);

    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);

    const badWord = await fetch(`${base}/api/word?q=123`);
    assert.equal(badWord.status, 400);

    const badBook = await fetch(`${base}/api/books/detail?id=abc`);
    assert.equal(badBook.status, 400);
  });
});
