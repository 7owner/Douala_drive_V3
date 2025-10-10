const { Client } = require('pg');

// --- Données initiales ---
const carsData = [
    {
      name: "JETOUR T1",
      category: "SUV / Crossovers",
      price: "120 000 FCFA/jour",
      image: "assets/voiture1.jpg",
      quantity: 5,
      features: [
        "Design moderne et valorisant",
        "Hybride rechargeable : économies & écologie",
        "Écran tactile central, connectivité avancée",
        "Conduite confortable et silencieuse"
      ],
      details: [
        "assets/voiture_interieure1_1.jpg",
        "assets/voiture_interieure1_2.jpg",
        "assets/voiture_interieure1_3.jpg"
      ]
    },
    {
      name: "JETOUR DASHING",
      category: "SUV / Crossovers",
      price: "85 000 FCFA/jour", 
      image: "assets/Voiture2.jpg",
      quantity: 7,
      features: [
        "7 vraies places familiales",
        "Toit panoramique pour une expérience haut de gamme",
        "Système audio premium",
        "Sécurité avancée (assistances, caméra 360°)"
      ],
      details: [
        "assets/voiture_interieure2_1.jpg",
        "assets/voiture_interieure2_2.jpg"
      ]
    },
    {
      name: "JMC GRAND AVENUE",
      category: "Pick-up / Utilitaire",
      price: "90 000 FCFA/jour",
      image: "assets/voiture3.jpg",
      quantity: 4,
      features: [
        "Pick-up double cabine spacieux",
        "Polyvalent pour travail & famille",
        "Grande capacité de chargement/remorquage",
        "Confort moderne (écran tactile, sécurité, climatisation)"
      ],
      details: [
        "assets/voiture_interieure3_1.jpg"
      ]
    },
    {
      name: "JETOUR X670",
      category: "SUV / Crossovers",
      price: "85 000 FCFA/jour",
      image: "assets/voiture4.jpg",
      quantity: 6,
      features: [
        "SUV haut de gamme, luxe et modernité",
        "Intérieur premium spacieux",
        "Technologies embarquées avancées",
        "Parfait pour déplacements d'affaires/événementiels"
      ],
      details: [
        "assets/voiture_interieure4_1.jpg"
      ]
    },
    {
      name: "JETOUR X50",
      category: "SUV / Crossovers",
      price: "130 000 FCFA/jour",
      image: "assets/Voiture5.jpg",
      quantity: 3,
      features: [
        "SUV urbain compact & économique",
        "Conduite facile, idéale ville & loisirs",
        "Connectivité smartphone",
        "Excellente consommation, budget maîtrisé"
      ],
      details: [
        "assets/voiture_interieure5_1.jpg",
        "assets/voiture_interieure5_2.jpg"
      ]
    },
    {
      name: "JETOUR T2",
      category: "SUV / Crossovers",
      price: "120 000 FCFA/jour",
      image: "assets/media_12.jpg",
      quantity: 5,
      features: [
        "Design moderne et robuste, look SUV d’aventure",
        "Intérieur spacieux et modulable, sièges ventilés, toit panoramique",
        "Technologie embarquée haut de gamme : écran tactile XXL, audio Sony 12 HP, caméra 360°",
        "Vraies capacités tout-terrain : 4 roues motrices, 7 modes de conduite, coffre massif"
      ],
      details: [
        "assets/voiture6_1.jpg",
        "assets/voiture6_2.jpg",
        "assets/voiture6_3.jpg"
      ]
    }
];
const commentsData = [
    { car_name: 'JETOUR T2', author: 'Julien M.', rating: 5, text: 'Véhicule incroyable, très puissant et confortable. Parfait pour les longs trajets en famille.' },
    { car_name: 'JETOUR T2', author: 'Sarah L.', rating: 4, text: "Look d'aventurier qui fait tourner les têtes. L'écran est immense, peut-être un peu trop !" },
    { car_name: 'JMC GRAND AVENUE', author: 'Patrice K.', rating: 5, text: "Robuste et fiable. Je l'ai utilisé pour un déménagement, sa capacité de chargement est impressionnante." },
    { car_name: 'JETOUR DASHING', author: 'Carine T.', rating: 4, text: "Très spacieux et le toit panoramique est un vrai plus pour les enfants." },
    { car_name: 'JETOUR X50', author: 'Alain P.', rating: 5, text: "Idéal pour la ville, facile à garer et consomme très peu. Service de location au top." },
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
        const carsCountResult = await client.query('SELECT COUNT(*) FROM cars');
        const carsCount = parseInt(carsCountResult.rows[0].count, 10);
        
        if (carsCount === 0) {
            console.log("La table 'cars' est vide, insertion des données initiales...");
            for (const car of carsData) {
                let tags = [];
                if (car.category.includes("SUV")) tags.push("SUV");
                if (car.name.includes("JETOUR")) tags.push("High-Tech");
                if (car.name.includes("DASHING") || car.name.includes("X90") || car.name.includes("T2")) tags.push("Famille", "Confort");
                if (car.name.includes("GRAND AVENUE")) tags.push("Utilitaire", "Robuste");
                if (car.name.includes("X50")) tags.push("Économique", "Urbain");
                if (car.name.includes("X670")) tags.push("Luxe", "Affaires");
                if (car.name.includes("T1")) tags.push("Luxe", "High-Tech");

                const query = 'INSERT INTO cars (name, category, price, image, features, details, quantity, tags) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)';
                const values = [
                    car.name,
                    car.category,
                    car.price,
                    car.image,
                    JSON.stringify(car.features),
                    JSON.stringify(car.details),
                    car.quantity,
                    JSON.stringify(tags)
                ];
                await client.query(query, values);
            }
            console.log(`${carsData.length} voitures insérées.`);

            // Insérer les commentaires associés
            const res = await client.query('SELECT id, name FROM cars');
            const carIdMap = new Map(res.rows.map(car => [car.name, car.id]));
            for (const comment of commentsData) {
                const carId = carIdMap.get(comment.car_name);
                if (carId) {
                    await client.query(
                        'INSERT INTO comments (car_id, author, rating, comment_text) VALUES ($1, $2, $3, $4)',
                        [carId, comment.author, comment.rating, comment.text]
                    );
                }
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
