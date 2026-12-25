import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../BE/dist/app.module.js';

const TEST_URI = process.env.MONGODB_URI ?? '';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'Demo@2026!';

test('integration: MongoDB 9.0.9 readiness, login, portal isolation, me, and logout', { skip: !TEST_URI }, async () => {
  const app = await NestFactory.create(AppModule, { logger: false });
  try {
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const base = (await app.getUrl()) + '/api/v1';

    // 1. Readiness reports connected MongoDB 9.x replica set
    const readyRes = await fetch(`${base}/health/ready`);
    assert.equal(readyRes.status, 200);
    const ready = await readyRes.json();
    assert.equal(ready.database, 'connected');
    assert.match(ready.mongoVersion, /^9\.0\.9/);
    assert.equal(ready.replicaSet, 'rs0');

    // 2. Wrong password rejected with 401
    const badRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'student', password: 'WrongPassword!', portal: 'student' }),
    });
    assert.equal(badRes.status, 401);

    // 3. Portal isolation: student (ACT-03) denied on management portal (403)
    const crossStudent = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'student', password: DEMO_PASSWORD, portal: 'management' }),
    });
    assert.equal(crossStudent.status, 403);

    // 4. Portal isolation: reviewer (ACT-06) denied on student portal (403)
    const crossStaff = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'reviewer', password: DEMO_PASSWORD, portal: 'student' }),
    });
    assert.equal(crossStaff.status, 403);

    // 5. Valid student login -> /me succeeds -> /logout revokes -> /me returns 401
    const loginRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'student', password: DEMO_PASSWORD, portal: 'student' }),
    });
    assert.equal(loginRes.status, 200);
    const { token, user } = await loginRes.json();
    assert.equal(user.role, 'ACT-03');
    assert.equal(user.portal, 'student');
    assert.ok(token);

    const meRes = await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(meRes.status, 200);
    const me = await meRes.json();
    assert.equal(me.username, 'student');

    const logoutRes = await fetch(`${base}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(logoutRes.status, 200);

    const meAfter = await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(meAfter.status, 401);
  } finally {
    await app.close();
  }
});
