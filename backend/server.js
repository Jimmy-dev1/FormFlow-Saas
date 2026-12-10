const express = require('express');
const { Pool } = require('pg');

const app = express();
const port = Number(process.env.PORT || 5000);
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'formflow',
  user: process.env.DB_USER || 'formflow',
  password: process.env.DB_PASSWORD || 'formflow',
  connectionTimeoutMillis: 3000
});

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (error) {
    console.error('Health check failed:', error.message);
    res.status(503).json({ status: 'unavailable' });
  }
});

app.get('/api/version', (_req, res) => {
  res.json({ version: process.env.IMAGE_TAG || 'dev' });
});

app.get('/api/submissions', async (_req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, company, message, created_at FROM submissions ORDER BY created_at DESC LIMIT 100'
    );
    res.json({ submissions: result.rows });
  } catch (error) {
    next(error);
  }
});

app.post('/api/submissions', async (req, res, next) => {
  const { name, email, company = '', message = '' } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ error: 'Name is required and must be 100 characters or fewer.' });
  }
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }
  if (typeof company !== 'string' || company.length > 120) {
    return res.status(400).json({ error: 'Company must be 120 characters or fewer.' });
  }
  if (typeof message !== 'string' || message.length > 1000) {
    return res.status(400).json({ error: 'Message must be 1000 characters or fewer.' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO submissions (name, email, company, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, company, message, created_at`,
      [name.trim(), email.trim(), company.trim(), message.trim()]
    );
    res.status(201).json({ submission: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error('Request failed:', error.message);
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

async function initializeDatabase() {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS submissions (
          id BIGSERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          email VARCHAR(254) NOT NULL,
          company VARCHAR(120) NOT NULL DEFAULT '',
          message VARCHAR(1000) NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      console.log('Database is ready; submissions table ensured.');
      return;
    } catch (error) {
      console.error(`Database not ready (attempt ${attempt}): ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, Math.min(2000 * attempt, 10000)));
    }
  }
}

async function start() {
  await initializeDatabase();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`FormFlow API listening on port ${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      pool.end().then(() => process.exit(0)).catch(error => {
        console.error('Database pool shutdown failed:', error.message);
        process.exit(1);
      });
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch(error => {
  console.error('API startup failed:', error);
  process.exit(1);
});
