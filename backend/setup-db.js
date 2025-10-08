const { Client } = require('pg');

// --- Données initiales ---
const carsData = [
    // ... (les données des voitures restent les mêmes)
];
const commentsData = [
    // ... (les données des commentaires restent les mêmes)
];

// --- Configuration de la base de données ---
const isProduction = process.env.NODE_ENV === 'production';
const connectionConfig = isProduction 
    ? { 
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false } 
      } 
    : {
        user: 'postgres',
        host: 'localhost',
        database: 'douala_rent',
        password: 'admin',
        port: 5432,
    };

// --- Logique du script ---
async function setupDatabase() {
    const client = new Client(connectionConfig);
    try {
        await client.connect();
        console.log("Connecté à la base de données.");

        // 1. Créer la table 'cars' si elle n'existe pas
        await client.query(`
            CREATE TABLE IF NOT EXISTS cars (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                category VARCHAR(255),
                price VARCHAR(255),
                image VARCHAR(255),
                features JSONB,
                details JSONB,
                quantity INT DEFAULT 1,
                tags JSONB
            );
        `);
        console.log("Table 'cars' vérifiée/créée.");

        // 2. Créer la table 'bookings' si elle n'existe pas
        await client.query(`
            CREATE TABLE IF NOT EXISTS bookings (
                id SERIAL PRIMARY KEY,
                car_id INT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
                start_date TIMESTAMP NOT NULL,
                end_date TIMESTAMP NOT NULL,
                customer_name VARCHAR(255) NOT NULL,
                customer_phone VARCHAR(255),
                customer_email VARCHAR(255)
            );
        `);
        console.log("Table 'bookings' vérifiée/créée.");

        // 3. Créer la table 'comments' si elle n'existe pas
        await client.query(`
            CREATE TABLE IF NOT EXISTS comments (
                id SERIAL PRIMARY KEY,
                car_id INT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
                author VARCHAR(255) NOT NULL,
                rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
                comment_text TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log("Table 'comments' vérifiée/créée.");

        // 4. Insérer les données initiales seulement si la table 'cars' est vide
        const carsCount = await client.query('SELECT COUNT(*) FROM cars');
        if (parseInt(carsCount.rows[0].count, 10) === 0) {
            console.log("La table 'cars' est vide, insertion des données initiales...");
            for (const car of carsData) {
                // ... (logique d'insertion des voitures)
            }
            console.log(`${carsData.length} voitures insérées.`);

            // Insérer les commentaires associés
            const res = await client.query('SELECT id, name FROM cars');
            const carIdMap = new Map(res.rows.map(car => [car.name, car.id]));
            for (const comment of commentsData) {
                // ... (logique d'insertion des commentaires)
            }
            console.log(`${commentsData.length} commentaires insérés.`);
        } else {
            console.log("La table 'cars' contient déjà des données, l'insertion est ignorée.");
        }

        console.log('\nConfiguration de la base de données terminée ! ✨');

    } catch (error) {
        console.error('Une erreur est survenue lors de la configuration de la base de données:', error);
        process.exit(1); // Quitte le script en cas d'erreur
    } finally {
        if (client) {
            await client.end();
            console.log('Connexion fermée.');
        }
    }
}

setupDatabase();
