const { Pool } = require('pg');

// Détermine si l'application est en environnement de production
const isProduction = process.env.NODE_ENV === 'production';

// Configuration de la connexion
// Utilise la variable d'environnement DATABASE_URL en production, sinon la config locale
const connectionConfig = isProduction 
    ? { 
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false } // Requis pour les connexions SSL sur Render
      }
    : {
        user: 'postgres',
        host: 'localhost',
        database: 'douala_rent',
        password: 'admin',
        port: 5432,
    };

// Créer un "pool" de connexions.
const pool = new Pool(connectionConfig);

// Exporter une fonction pour pouvoir exécuter des requêtes
const query = async (sql, params) => {
    const client = await pool.connect();
    try {
        const res = await client.query(sql, params);
        return res.rows;
    } finally {
        client.release();
    }
}

module.exports = { query, pool };
