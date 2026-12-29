require('dotenv').config();
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const cors = require('cors');
const { db, initSchema } = require('./db');
const { seedDatabase } = require('./seed');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const clientsRoutes = require('./routes/clients');
const ordersRoutes = require('./routes/orders');
const paymentsRoutes = require('./routes/payments');
const vehiclesRoutes = require('./routes/vehicles');
const driversRoutes = require('./routes/drivers');
const expensesRoutes = require('./routes/expenses');
const salariesRoutes = require('./routes/salaries');
const driverPortalRoutes = require('./routes/driverPortal');

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const isProduction = process.env.NODE_ENV === 'production';

const ready = initSchema()
  .then(() => seedDatabase())
  .then(() => db.prepare("DELETE FROM request_audit_logs WHERE occurred_at < datetime('now', '-180 days')").run());

app.use((req, res, next) => {
  ready.then(() => next()).catch(next);
});

// Baseline browser security headers. The frontend and API are served from one origin.
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  if (isProduction) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

if (isProduction && (!process.env.APP_URL || !/^https:\/\//i.test(process.env.APP_URL))) {
  throw new Error('Production requires APP_URL to be set to the public HTTPS origin.');
}

const allowedOrigin = process.env.APP_URL ? new URL(process.env.APP_URL).origin : null;
app.use(cors({
  origin(origin, callback) {
    if (!origin || !allowedOrigin || origin === allowedOrigin) return callback(null, true);
    return callback(new Error('Origin is not allowed.'));
  },
}));
app.use(express.json({ limit: '200kb' }));

// Retain minimal application access logs for 180 days. Request bodies and tokens are never logged.
app.use((req, res, next) => {
  res.on('finish', () => {
    Promise.resolve()
      .then(() => db.prepare(`INSERT INTO request_audit_logs (method, path, status, user_id, client_ip)
                              VALUES (?, ?, ?, ?, ?)`)
        .run(req.method, req.path.slice(0, 200), res.statusCode, req.user?.id || null, req.ip || null))
      .catch((err) => console.error('Could not write access audit log:', err.message));
  });
  next();
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'Maruthi Transport', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/vehicles', vehiclesRoutes);
app.use('/api/drivers', driversRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/salaries', salariesRoutes);
app.use('/api/driver', driverPortalRoutes);

// Serve built React client in production
const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found.' });
    }
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.send(
      '<h2>Maruthi Transport API is running.</h2><p>Run <code>npm run build</code> to build the frontend.</p>'
    );
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

if (require.main === module) {
  ready
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Maruthi Transport server running at http://localhost:${PORT}`);
      });
    })
    .catch((error) => {
      console.error('Could not initialize the application:', error.message);
      process.exitCode = 1;
    });
}

module.exports = app;
