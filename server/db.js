import pg from 'pg';

const databasePassword = process.env.IMPOSSIBLE_LIBRARY_DB_PASSWORD;

if (!databasePassword) {
  throw new Error(
    'IMPOSSIBLE_LIBRARY_DB_PASSWORD must be set before starting the Library.'
  );
}

const pool = new pg.Pool({
  host: 'localhost',
  database: 'valravn_db',
  user: 'postgres',
  password: databasePassword,
  port: 5432,
});

async function initDb() {
  await pool.query(`ALTER TABLE IF EXISTS memories ADD COLUMN IF NOT EXISTS ai VARCHAR(20) DEFAULT 'valravn'`);
}

export { initDb };
export default pool;
