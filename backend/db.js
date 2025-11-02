const { Pool } = require('pg');

// Détermine si l'application est en environnement de production
const isProduction = process.env.NODE_ENV === 'production';

// Crée le pool de manière résiliente: ne pas planter si DATABASE_URL est absent
let pool = null;
try {
  if (isProduction) {
    if (process.env.DATABASE_URL) {
      pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
      });
    } else {
      console.warn('DATABASE_URL manquant en production: DB désactivée.');
    }
  } else {
    pool = new Pool({
      user: 'postgres',
      host: 'localhost',
      database: 'douala_rent',
      password: 'admin',
      port: 5432,
    });
  }
} catch (e) {
  console.error('Erreur lors de la création du pool PostgreSQL:', e.message);
  pool = null;
}

// Fonction utilitaire de requête. Lève une erreur claire si la DB n'est pas dispo
const query = async (sql, params) => {
  if (!pool) throw new Error('Database not configured');
  const client = await pool.connect();
  try {
    const res = await client.query(sql, params);
    return res.rows;
  } finally {
    client.release();
  }
};

module.exports = { query, pool };

