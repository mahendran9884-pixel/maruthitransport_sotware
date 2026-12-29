require('dotenv').config();

const { db } = require('./db');
const { hashPassword } = require('./auth');

async function seedDatabase() {
  const userCount = (await db.prepare('SELECT COUNT(*) AS count FROM users').get()).count;
  if (userCount > 0) return false;

  const username = String(process.env.ADMIN_INITIAL_USERNAME || '').trim();
  const email = String(process.env.ADMIN_INITIAL_EMAIL || '').trim();
  const password = String(process.env.ADMIN_INITIAL_PASSWORD || '');

  if (!username || !email || password.length < 12) {
    throw new Error(
      'Set ADMIN_INITIAL_USERNAME, ADMIN_INITIAL_EMAIL, and ADMIN_INITIAL_PASSWORD (at least 12 characters) in .env before first startup.'
    );
  }

  const result = await db.prepare(
    `INSERT INTO users (username, email, password_hash, role, name, driver_id)
     VALUES (?, ?, ?, 'admin', ?, NULL)
     ON CONFLICT DO NOTHING`
  ).run(username, email, hashPassword(password), username);
  return result.changes > 0;
}

if (require.main === module) {
  seedDatabase()
    .then((created) => {
      console.log(created ? 'Created the initial admin account.' : 'Database already has user accounts.');
    })
    .catch((error) => {
      console.error('Could not create the initial admin account:', error.message);
      process.exitCode = 1;
    });
}

module.exports = { seedDatabase };
