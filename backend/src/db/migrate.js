const fs = require('fs');
const path = require('path');
const pool = require('./pool');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function runMigrations(direction = 'up') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const files = fs.readdirSync(MIGRATIONS_DIR)
      .filter(f => f.endsWith('.sql'))
      .sort();

    if (direction === 'up') {
      for (const file of files) {
        const { rows } = await client.query(
          'SELECT 1 FROM schema_migrations WHERE name = $1',
          [file]
        );

        if (rows.length === 0) {
          console.log(`Applying migration: ${file}`);
          const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
          await client.query(sql);
          await client.query(
            'INSERT INTO schema_migrations (name) VALUES ($1)',
            [file]
          );
          console.log(`Migration applied: ${file}`);
        }
      }
    } else if (direction === 'down') {
      for (const file of files.reverse()) {
        const { rows } = await client.query(
          'SELECT 1 FROM schema_migrations WHERE name = $1',
          [file]
        );

        if (rows.length > 0) {
          console.log(`Reverting migration: ${file}`);
          await client.query(
            'DELETE FROM schema_migrations WHERE name = $1',
            [file]
          );
          console.log(`Migration reverted: ${file}`);
        }
      }
    }

    await client.query('COMMIT');
    console.log('Migrations completed successfully');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

const direction = process.argv[2] || 'up';
runMigrations(direction).catch(err => {
  console.error('Fatal migration error:', err);
  process.exit(1);
});
