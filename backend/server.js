const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config(); // Charger les variables d'environnement
const db = require('./db'); // Importer notre module de base de données
const sgMail = require('@sendgrid/mail'); // Importer SendGrid

// Configurer SendGrid uniquement si la clé est présente pour éviter un crash en dev
if (process.env.SENDGRID_API_KEY) {
  try {
    sgMail.setApiKey(process.env.SENDGRID_API_KEY);
  } catch (e) {
    console.warn('SendGrid non initialisé (clé invalide). Les e-mails seront ignorés.');
  }
} else {
  console.warn('SENDGRID_API_KEY manquant. Les e-mails de confirmation seront ignorés.');
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// 🔧 Désactiver le cache pour HTML/CSS/JS
app.use((req, res, next) => {
  if (req.path.endsWith('.html') || req.path.endsWith('.js') || req.path.endsWith('.css')) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// 🧩 Servir les fichiers statiques depuis la racine du projet
app.use(express.static(path.join(__dirname, '..')));

// 🧭 Route principale — évite le H10 sur Heroku
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// Admin logout helper: trigger a 401 to clear Basic Auth, then redirect
app.get('/admin/logout', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('html').send(`<!doctype html><meta charset="utf-8"><title>Déconnexion…</title>
  <style>body{font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;background:#0f172a;color:#e2e8f0;display:grid;place-items:center;height:100vh}</style>
  <h1>Déconnexion…</h1>
  <script>
    (async () => {
      try { await fetch('/admin/force-401', { cache: 'no-store' }); } catch (_) {}
      location.href = '/pages/clients.html?logged_out=1';
    })();
  </script>`);
});

// Endpoint that always returns 401 to reset Basic credentials in the browser
app.get('/admin/force-401', (req, res) => {
  res.setHeader('WWW-Authenticate', 'Basic realm="DoualaDrive"');
  res.status(401).send('Déconnecté');
});

// Health checks
app.get('/healthz', (req, res) => {
  res.status(200).json({ ok: true });
});
app.get('/healthz/db', async (req, res) => {
  try {
    if (!db.pool) return res.status(503).json({ ok: false, db: 'unconfigured' });
    await db.query('SELECT 1');
    res.status(200).json({ ok: true, db: 'ok' });
  } catch (e) {
    res.status(503).json({ ok: false, error: e.message });
  }
});

// --- NOUVELLES ROUTES API ---

// Endpoint pour récupérer toutes les voitures (avec option de filtrage par tag)
app.get('/api/cars', async (req, res) => {
    const { tag } = req.query;
    let query = 'SELECT * FROM cars';
    let params = [];

    if (tag) {
        // Utilise l'opérateur de conteneur JSONB de PostgreSQL (`@>`)
        // Assure que la colonne `tags` est de type JSONB
        query += ' WHERE tags @> $1';
        params.push(JSON.stringify([tag])); 
    }

    try {
        const cars = await db.query(query, params);
        const parsedCars = cars.map(car => ({
            ...car,
            // Les colonnes JSONB sont automatiquement parsées par `node-postgres`
            features: car.features || [],
            details: car.details || [],
            tags: car.tags || []
        }));
        res.status(200).json(parsedCars);
    } catch (error) {
        console.error("Error fetching cars:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des voitures." });
    }
});

// Endpoint pour récupérer tous les tags uniques disponibles
app.get('/api/tags', async (req, res) => {
    try {
        const result = await db.query('SELECT tags FROM cars');
        const allTags = new Set();
        result.forEach(row => {
            if (row.tags) {
                // `node-postgres` parse automatiquement les colonnes JSON/JSONB
                row.tags.forEach(tag => allTags.add(tag));
            }
        });
        res.status(200).json(Array.from(allTags));
    } catch (error) {
        console.error("Error fetching tags:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des tags." });
    }
});

// Endpoint pour récupérer les détails et les commentaires d'une voiture spécifique
app.get('/api/comments', async (req, res) => {
    const { car_id } = req.query;
    if (!car_id) {
        return res.status(400).json({ success: false, message: "L'ID de la voiture est requis." });
    }

    try {
        // 1. Récupérer les détails de la voiture
        const cars = await db.query('SELECT id, name, category, image FROM cars WHERE id = $1', [car_id]);
        if (cars.length === 0) {
            return res.status(404).json({ success: false, message: "Voiture non trouvée." });
        }
        const carDetails = cars[0];

        // 2. Récupérer les commentaires associés
        const comments = await db.query('SELECT author, rating, comment_text, created_at FROM comments WHERE car_id = $1 ORDER BY created_at DESC', [car_id]);

        // 3. Renvoyer une réponse combinée
        res.status(200).json({ success: true, car: carDetails, comments: comments });

    } catch (error) {
        console.error("Error fetching comments:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des commentaires." });
    }
});

// Endpoint pour récupérer une liste de voitures par leurs IDs (pour le panier)
app.post('/api/cars-by-ids', async (req, res) => {
    const { ids } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ success: false, message: "Un tableau d'IDs est requis." });
    }

    try {
        // Utilise l'opérateur ANY de PostgreSQL pour faire correspondre les IDs dans le tableau
        const query = 'SELECT * FROM cars WHERE id = ANY($1::int[])';
        const cars = await db.query(query, [ids]);
        
        const parsedCars = cars.map(car => ({
            ...car,
            features: car.features || [],
            details: car.details || [],
            tags: car.tags || []
        }));

        res.status(200).json(parsedCars);
    } catch (error) {
        console.error("Error fetching cars by IDs:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des voitures." });
    }
});


// --- ROUTES API ADMIN ---

// Endpoint pour récupérer toutes les voitures (pour l'admin)
app.get('/api/admin/cars', async (req, res) => {
    try {
        const cars = await db.query('SELECT * FROM cars');
        const parsedCars = cars.map(car => ({
            ...car,
            features: car.features || [],
            details: car.details || [],
            tags: car.tags || []
        }));
        res.status(200).json(parsedCars);
    } catch (error) {
        console.error("Error fetching admin cars:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des voitures (admin)." });
    }
});

// Endpoint pour récupérer toutes les réservations (pour l'admin)
app.get('/api/admin/bookings', async (req, res) => {
    try {
        const bookings = await db.query(`
            SELECT b.*, c.name AS car_name, c.image AS car_image
            FROM bookings b
            JOIN cars c ON b.car_id = c.id
            ORDER BY b.start_date DESC
        `);
        // Forcer le navigateur à ne jamais mettre en cache cette réponse
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.status(200).json(bookings);
    } catch (error) {
        console.error("Error fetching admin bookings:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des réservations (admin)." });
    }
});

// Endpoint pour les statistiques d'aperçu (total voitures, total réservations)
app.get('/api/admin/stats/overview', async (req, res) => {
    try {
        const totalCarsResult = await db.query('SELECT SUM(quantity) AS count FROM cars');
        const totalBookingsResult = await db.query('SELECT COUNT(*) AS count FROM bookings');
        
        res.status(200).json({
            totalCars: totalCarsResult[0].count,
            totalBookings: totalBookingsResult[0].count
        });
    } catch (error) {
        console.error("Error fetching overview stats:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des statistiques d'aperçu." });
    }
});

// Endpoint pour les voitures les plus sollicitées
app.get('/api/admin/stats/most-requested-cars', async (req, res) => {
    try {
        const mostRequested = await db.query(`
            SELECT c.name AS car_name, COUNT(b.id) AS booking_count
            FROM bookings b
            JOIN cars c ON b.car_id = c.id
            GROUP BY c.id, c.name
            ORDER BY booking_count DESC
            LIMIT 5
        `);
        res.status(200).json(mostRequested);
    } catch (error) {
        console.error("Error fetching most requested cars:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des voitures les plus sollicitées." });
    }
});

// Endpoint pour les réservations par mois
app.get('/api/admin/stats/bookings-per-month', async (req, res) => {
    try {
        const bookingsPerMonth = await db.query(`
            SELECT
                TO_CHAR(start_date, 'YYYY-MM') AS month,
                COUNT(id) AS booking_count
            FROM bookings
            GROUP BY month
            ORDER BY month;
        `);
        res.status(200).json(bookingsPerMonth);
    } catch (error) {
        console.error("Error fetching bookings per month:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération des réservations par mois." });
    }
});

// Endpoint pour la popularité des voitures
app.get('/api/admin/stats/car-popularity', async (req, res) => {
    try {
        const carPopularity = await db.query(`
            SELECT
                c.name AS car_name,
                COUNT(b.id) AS booking_count
            FROM bookings b
            JOIN cars c ON b.car_id = c.id
            GROUP BY c.id, c.name
            ORDER BY booking_count DESC;
        `);
        res.status(200).json(carPopularity);
    } catch (error) {
        console.error("Error fetching car popularity:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération de la popularité des voitures." });
    }
});

// Endpoint pour le taux d'utilisation des voitures
app.get('/api/admin/stats/utilization', async (req, res) => {
    try {
        const carUtilization = await db.query(`
            SELECT
                c.name AS car_name,
                c.quantity AS total_quantity,
                COUNT(b.id) AS booking_count
            FROM cars c
            LEFT JOIN bookings b ON c.id = b.car_id
            GROUP BY c.id, c.name, c.quantity
            ORDER BY booking_count DESC;
        `);
        res.status(200).json(carUtilization);
    } catch (error) {
        console.error("Error fetching car utilization:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la récupération de l'utilisation des voitures." });
    }
});

// --- ROUTES API ADMIN (CRUD) ---

// POST /api/admin/cars - Ajouter une nouvelle voiture
app.post('/api/admin/cars', async (req, res) => {
    const { name, category, price, image, features, details, quantity, tags } = req.body;
    if (!name || !price || !image || !quantity) {
        return res.status(400).json({ success: false, message: "Nom, prix, image et quantité sont requis." });
    }
    try {
        const query = 'INSERT INTO cars (name, category, price, image, features, details, quantity, tags) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id';
        const values = [name, category, price, image, JSON.stringify(features || []), JSON.stringify(details || []), quantity, JSON.stringify(tags || [])];
        const result = await db.query(query, values);
        res.status(201).json({ success: true, message: "Voiture ajoutée avec succès.", id: result[0].id });
    } catch (error) {
        console.error("Error adding car:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de l'ajout de la voiture." });
    }
});

// PUT /api/admin/cars/:id - Modifier une voiture existante
app.put('/api/admin/cars/:id', async (req, res) => {
    const { id } = req.params;
    const { name, category, price, image, features, details, quantity, tags } = req.body;
    if (!name || !price || !image || !quantity) {
        return res.status(400).json({ success: false, message: "Nom, prix, image et quantité sont requis." });
    }
    try {
        const query = 'UPDATE cars SET name = $1, category = $2, price = $3, image = $4, features = $5, details = $6, quantity = $7, tags = $8 WHERE id = $9';
        const values = [name, category, price, image, JSON.stringify(features || []), JSON.stringify(details || []), quantity, JSON.stringify(tags || []), id];
        const result = await db.query(query, values);
        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, message: "Voiture non trouvée." });
        }
        res.status(200).json({ success: true, message: "Voiture mise à jour avec succès." });
    } catch (error) {
        console.error("Error updating car:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la mise à jour de la voiture." });
    }
});

// DELETE /api/admin/cars/:id - Supprimer une voiture
app.delete('/api/admin/cars/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const bookings = await db.query('SELECT COUNT(*) AS count FROM bookings WHERE car_id = $1', [id]);
        if (bookings[0].count > 0) {
            return res.status(409).json({ success: false, message: "Impossible de supprimer la voiture car elle a des réservations actives." });
        }

        const result = await db.query('DELETE FROM cars WHERE id = $1', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, message: "Voiture non trouvée." });
        }
        res.status(200).json({ success: true, message: "Voiture supprimée avec succès." });
    } catch (error) {
        console.error("Error deleting car:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la suppression de la voiture." });
    }
});

// DELETE /api/admin/bookings/:id - Annuler une réservation
app.delete('/api/admin/bookings/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const booking = await db.query('SELECT car_id FROM bookings WHERE id = $1', [id]);
        if (booking.length === 0) {
            return res.status(404).json({ success: false, message: "Réservation non trouvée." });
        }

        const result = await db.query('DELETE FROM bookings WHERE id = $1', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, message: "Réservation non trouvée." });
        }

        await db.query('UPDATE cars SET quantity = quantity + 1 WHERE id = $1', [booking[0].car_id]);

        res.status(200).json({ success: true, message: "Réservation annulée avec succès." });
    } catch (error) {
        console.error("Error canceling booking:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de l'annulation de la réservation." });
    }
});

// Endpoint pour créer une réservation (avec vérification de conflit)
app.post('/api/booking', async (req, res) => {
    const { car_id, start_date, end_date, name, phone, email } = req.body;

    if (!car_id || !start_date || !end_date || !name) {
        return res.status(400).json({ success: false, message: "Informations manquantes." });
    }

    try {
        const carsResult = await db.query('SELECT quantity FROM cars WHERE id = $1', [car_id]);
        
        if (!carsResult || carsResult.length === 0) {
            return res.status(404).json({ success: false, message: "Voiture non trouvée." });
        }

        const car = carsResult[0];
        if (car.quantity <= 0) {
            return res.status(409).json({ success: false, message: "Désolé, ce modèle de véhicule n'est plus disponible." });
        }

        const overlappingBookings = await db.query(
            `SELECT id FROM bookings 
             WHERE car_id = $1 AND (
                (start_date <= $2 AND end_date >= $2) OR 
                (start_date <= $3 AND end_date >= $3) OR
                (start_date >= $2 AND end_date <= $3)
             )`,
            [car_id, start_date, end_date]
        );

        if (overlappingBookings.length >= car.quantity) {
            return res.status(409).json({
                success: false, 
                message: 'Désolé, toutes les unités de ce véhicule sont déjà réservées pour la période sélectionnée. Veuillez choisir d\'autres dates.' 
            });
        }

        const insertQuery = `
            INSERT INTO bookings (car_id, start_date, end_date, customer_name, customer_phone, customer_email)
            VALUES ($1, $2, $3, $4, $5, $6) RETURNING id
        `;
        await db.query(insertQuery, [car_id, start_date, end_date, name, phone, email]);

        await db.query('UPDATE cars SET quantity = quantity - 1 WHERE id = $1', [car_id]);

        // --- Logique d'envoi d'e-mail ---
        try {
            const carInfo = await db.query('SELECT name FROM cars WHERE id = $1', [car_id]);
            const carName = carInfo[0].name;

            const msg = {
                to: email, // L'adresse e-mail du client
                from: 'Doualadrive@outlook.com', 
                subject: 'Confirmation de votre réservation chez DoualaLuxuryRent',
                html: `
                    <h1>Merci pour votre réservation !</h1>
                    <p>Bonjour ${name},</p>
                    <p>Nous avons le plaisir de vous confirmer votre réservation pour le véhicule suivant :</p>
                    <ul>
                        <li><strong>Véhicule :</strong> ${carName}</li>
                        <li><strong>Début de la location :</strong> ${new Date(start_date).toLocaleDateString('fr-FR')}</li>
                        <li><strong>Fin de la location :</strong> ${new Date(end_date).toLocaleDateString('fr-FR')}</li>
                    </ul>
                    <p>Nous vous contacterons bientôt pour finaliser les détails.</p>
                    <p>L'équipe DoualaLuxuryRent</p>
                `,
            };

            await sgMail.send(msg);
            console.log('E-mail de confirmation envoyé avec succès à', email);

        } catch (emailError) {
            console.error("Erreur lors de l'envoi de l'e-mail de confirmation:", emailError);
            // Ne pas bloquer la réponse au client même si l'e-mail échoue
        }

        res.status(201).json({
            success: true, 
            message: 'Réservation confirmée ! Vous recevrez bientôt un email de confirmation.' 
        });

    } catch (error) {
        console.error("Error creating booking:", error);
        res.status(500).json({ success: false, message: "Erreur du serveur lors de la création de la réservation." });
    }
});

// Endpoint pour réserver un panier complet (transactionnel)
app.post('/api/cart-booking', async (req, res) => {
    const { cart, start_date, end_date, name, phone, email } = req.body;

    if (!cart || !Array.isArray(cart) || cart.length === 0 || !start_date || !end_date || !name) {
        return res.status(400).json({ success: false, message: "Informations de réservation incomplètes." });
    }

    const client = await db.pool.connect(); // Utilise le pool directement pour la transaction

    try {
        await client.query('BEGIN'); // Démarrer la transaction

        // 1. Vérifier la disponibilité pour chaque voiture
        for (const carId of cart) {
            const carsResult = await client.query('SELECT name, quantity FROM cars WHERE id = $1', [carId]);
            if (carsResult.rows.length === 0) {
                throw new Error(`La voiture avec l'ID ${carId} n'existe pas.`);
            }
            const car = carsResult.rows[0];

            const overlappingBookings = await client.query(
                `SELECT COUNT(*) FROM bookings WHERE car_id = $1 AND (
                    (start_date <= $2 AND end_date >= $2) OR
                    (start_date <= $3 AND end_date >= $3) OR
                    (start_date >= $2 AND end_date <= $3)
                )`,
                [carId, start_date, end_date]
            );

            if (parseInt(overlappingBookings.rows[0].count, 10) >= car.quantity) {
                throw new Error(`Le véhicule '${car.name}' n'est pas disponible pour les dates sélectionnées.`);
            }
        }

        // 2. Si tout est disponible, insérer les réservations et mettre à jour les quantités
        for (const carId of cart) {
            const insertQuery = `
                INSERT INTO bookings (car_id, start_date, end_date, customer_name, customer_phone, customer_email)
                VALUES ($1, $2, $3, $4, $5, $6)
            `;
            await client.query(insertQuery, [carId, start_date, end_date, name, phone, email]);
            await client.query('UPDATE cars SET quantity = quantity - 1 WHERE id = $1', [carId]);
        }

        await client.query('COMMIT'); // Valider la transaction

        // --- Logique d'envoi d'e-mail récapitulatif ---
        try {
            const carDetailsQuery = 'SELECT name, price FROM cars WHERE id = ANY($1::int[])';
            const carDetailsResult = await db.query(carDetailsQuery, [cart]);

            const carListHtml = carDetailsResult.map(car => `<li><strong>${car.name}</strong> - ${car.price}</li>`).join('');

            const msg = {
                to: email,
                from: 'Doualadrive@outlook.com',
                subject: 'Récapitulatif de votre réservation DoualaLuxuryRent',
                html: `
                    <h1>Merci pour votre réservation de groupe !</h1>
                    <p>Bonjour ${name},</p>
                    <p>Nous avons le plaisir de vous confirmer votre réservation pour les véhicules suivants :</p>
                    <ul>${carListHtml}</ul>
                    <hr>
                    <p><strong>Période de location :</strong></p>
                    <ul>
                        <li><strong>Début :</strong> ${new Date(start_date).toLocaleDateString('fr-FR')}</li>
                        <li><strong>Fin :</strong> ${new Date(end_date).toLocaleDateString('fr-FR')}</li>
                    </ul>
                    <p>Nous vous contacterons bientôt pour finaliser les détails.</p>
                    <p>L\'équipe DoualaLuxuryRent</p>
                `
            };

            await sgMail.send(msg);
            console.log('E-mail de confirmation du panier envoyé avec succès à', email);

        } catch (emailError) {
            console.error("Erreur lors de l'envoi de l'e-mail de confirmation du panier:", emailError);
        }

        res.status(201).json({ success: true, message: "Toutes les voitures du panier ont été réservées avec succès !" });

    } catch (error) {
        await client.query('ROLLBACK'); // Annuler la transaction en cas d'erreur
        console.error("Error during cart booking transaction:", error.message);
        res.status(500).json({ success: false, message: error.message || "Erreur du serveur lors de la réservation du panier." });
    } finally {
        client.release(); // Libérer le client
    }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Serveur DoualaLuxuryRent (version DB) démarré sur le port ${PORT}`);
  if (process.env.NODE_ENV === 'production') {
    console.log('✅ Application déployée sur Heroku.');
  } else {
    console.log(`🌐 Accédez localement à : http://localhost:${PORT}`);
  }
});
