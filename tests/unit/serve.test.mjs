import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { start } from '../../scripts/serve.mjs';

const status = (port, path) => new Promise((resolve, reject) => {
  request({ host: '127.0.0.1', port, path }, (res) => {
    res.resume();
    resolve(res.statusCode);
  }).on('error', reject).end();
});

test('the local server answers a malformed address with 404 and keeps running', async () => {
  const server = await start(0);
  const { port } = server.address();
  assert.equal(await status(port, '/%E0%A4%A'), 404);
  assert.equal(await status(port, '/../../etc/passwd'), 404);
  assert.equal(await status(port, '/'), 200);
  server.close();
});
