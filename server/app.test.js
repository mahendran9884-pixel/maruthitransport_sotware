const test = require('node:test');
const assert = require('node:assert/strict');

test('API initializes with SQLite and handles health and login requests', async () => {
  process.env.NODE_ENV = 'test';
  process.env.SQLITE_DB_PATH = ':memory:';
  delete process.env.DATABASE_URL;
  process.env.ADMIN_INITIAL_USERNAME = 'test-admin';
  process.env.ADMIN_INITIAL_EMAIL = 'test-admin@example.com';
  process.env.ADMIN_INITIAL_PASSWORD = 'test-password-for-app-tests';

  const { db } = require('./db');
  const app = require('./index');
  const server = app.listen(0);

  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const health = await fetch(`${baseUrl}/api/health`, { headers: { Connection: 'close' } });
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, 'ok');

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Connection: 'close' },
      body: JSON.stringify({ username: 'missing-user', password: 'not-the-password' }),
    });
    assert.equal(login.status, 401);
    assert.deepEqual(await login.json(), { error: 'Invalid username or password.' });
  } finally {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
  }
});
