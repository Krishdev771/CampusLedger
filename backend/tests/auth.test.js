import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PASSWORD, startTestApp } from './helpers/testApp.js';

let app;
before(async () => { app = await startTestApp('auth'); });
after(() => app.stop());

test('signs in with an httpOnly, same-site cookie and signs out', async () => {
  const agent = app.client();
  const res = await agent.post('/api/auth/login').send({ email: 'ADMIN@campusledger.test', password: PASSWORD });
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body.user).sort(), ['email', 'fullName', 'id', 'role']);
  assert.match(res.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/);
  assert.equal((await agent.get('/api/auth/me')).status, 200);
  assert.equal((await agent.post('/api/auth/logout')).status, 204);
  assert.equal((await agent.get('/api/auth/me')).status, 401);
});

test('gives the same answer for a wrong password, unknown email and injection', async () => {
  for (const [email, password] of [['admin@campusledger.test', 'wrong'], ['nobody@campusledger.test', 'wrong'], ['admin@campusledger.test', "' OR '1'='1"]]) {
    const res = await app.client().post('/api/auth/login').send({ email, password });
    assert.equal(res.status, 401);
    assert.equal(res.body.error.message, 'Incorrect email or password.');
  }
  const objectInput = await app.client().post('/api/auth/login').send({ email: { email: 1 }, password: 'x' });
  assert.equal(objectInput.status, 400);
});

test('stores neither passwords nor login tokens in plain text', async () => {
  const agent = await app.signIn('admin');
  const user = await app.queryOne('SELECT password_hash FROM users WHERE id = ?', [agent.user.id]);
  assert.match(user.password_hash, /^\$2[aby]\$/);
  const session = await app.queryOne('SELECT token_hash FROM user_sessions LIMIT 1');
  assert.match(session.token_hash, /^[0-9a-f]{64}$/);
});

test('blocks requests without the application header', async () => {
  const res = await app.client().post('/api/auth/login').set('X-Requested-With', 'other').send({ email: 'a@b.co', password: 'x' });
  assert.equal(res.status, 403);
});

test('each role reaches only its own API', async () => {
  const agents = { student: await app.signIn('krish.tanwar'), faculty: await app.signIn('meera.krishnan'), admin: await app.signIn('admin') };
  const paths = { student: '/api/student/summary', faculty: '/api/faculty/classes', admin: '/api/admin/overview' };
  for (const [role, agent] of Object.entries(agents)) {
    for (const [area, path] of Object.entries(paths)) {
      assert.equal((await agent.get(path)).status, role === area ? 200 : 403, `${role} -> ${area}`);
    }
  }
  for (const path of Object.values(paths)) assert.equal((await app.client().get(path)).status, 401);
});

test('changing the password ends other sessions', async () => {
  const [first, second] = [await app.signIn('kavita.rao'), await app.signIn('kavita.rao')];
  const change = (body) => first.post('/api/auth/change-password').send(body);
  assert.equal((await change({ currentPassword: 'wrong', newPassword: 'Another@123' })).status, 400);
  assert.equal((await change({ currentPassword: PASSWORD, newPassword: 'short' })).status, 400);
  assert.equal((await change({ currentPassword: PASSWORD, newPassword: 'Another@123' })).status, 204);
  assert.equal((await first.get('/api/auth/me')).status, 200);
  assert.equal((await second.get('/api/auth/me')).status, 401);
});

test('deactivation takes effect immediately', async () => {
  const [admin, student] = [await app.signIn('admin'), await app.signIn('tara.bose')];
  assert.equal((await admin.patch(`/api/admin/users/${student.user.id}/active`).send({ isActive: false })).status, 200);
  assert.equal((await student.get('/api/auth/me')).status, 401);
  const res = await app.client().post('/api/auth/login').send({ email: 'tara.bose@campusledger.test', password: PASSWORD });
  assert.equal(res.status, 403);
  assert.equal((await admin.patch(`/api/admin/users/${admin.user.id}/active`).send({ isActive: false })).status, 409);
});
