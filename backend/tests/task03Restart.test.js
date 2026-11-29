import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { startTestDB, stopTestDB } from './helpers/db.js';

test('TASK-03 actual Node backend process restart preserves a MongoDB unit', { timeout: 120000 }, async () => {
  let child, port, uri, logs = '';
  const stop = async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const done = once(child, 'exit'); child.kill(); await done;
    }
    child = null;
  };
  const start = async () => {
    logs = '';
    child = spawn(process.execPath, [fileURLToPath(new URL('../src/server.js', import.meta.url))], {
      env: { ...process.env, NODE_ENV: 'test', MONGODB_URI: uri, PORT: String(port), JWT_SECRET: 'task03-restart-test-secret-at-least-32-characters' }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', d => { logs += d; }); child.stderr.on('data', d => { logs += d; });
    for (let i = 0; i < 200; i++) {
      if (child.exitCode !== null) throw new Error(logs);
      try { if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) return; } catch { /* not listening yet */ }
      await sleep(100);
    }
    throw new Error(`Server startup timed out: ${logs}`);
  };
  const api = (path, options) => fetch(`http://127.0.0.1:${port}/api${path}`, options);
  const json = (body, token, method = 'POST') => ({ method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  try {
    uri = await startTestDB();
    const socket = createServer(); socket.listen(0, '127.0.0.1'); await once(socket, 'listening'); port = socket.address().port;
    await new Promise(resolve => socket.close(resolve));
    await start();
    const login = await api('/auth/login', json({ username: 'bagsh', password: 'teacher123' })); assert.equal(login.status, 200);
    const { token } = await login.json();
    const created = await api('/units/path/C01', json({ title: `Restart ${Date.now()}`, xp: 70, unitGroup: 2 }, token));
    assert.equal(created.status, 201); const record = await created.json();
    await stop(); await start();
    const list = await api('/units/path/C01', { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(list.status, 200); assert.equal((await list.json()).find(u => u.id === record.id)?.title, record.title);
    assert.equal((await api(`/units/path/${record.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status, 204);
  } finally { await stop(); await stopTestDB(); }
});
