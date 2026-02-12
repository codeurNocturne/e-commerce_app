// Charger les variables d'environnement
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuration Supabase depuis .env
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Créer le dossier uploads s'il n'existe pas
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configuration de multer pour l'upload de fichiers
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadsDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Seules les images sont autorisées!'));
        }
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Ajoutez ceci après les imports dans server.js
app.use(express.static(path.join(__dirname, '.')));

// Servir les fichiers uploadés
app.use('/uploads', express.static(uploadsDir));

// Ajoutez une route pour la racine :
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Routes produits
app.get('/api/produits', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('produits')
            .select('*, categories(nom)')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/produits/:id', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('produits')
            .select('*, categories(nom)')
            .eq('id', req.params.id)
            .single();
        
        if (error) throw error;
        
        // Incrémenter les vues
        await supabase
            .from('produits')
            .update({ vues: data.vues + 1 })
            .eq('id', req.params.id);
        
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/produits', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('produits')
            .insert([req.body])
            .select();
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/produits/:id', async (req, res) => {
    try {
        const { error } = await supabase
            .from('produits')
            .delete()
            .eq('id', req.params.id);
        
        if (error) throw error;
        res.json({ message: 'Produit supprimé' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Routes catégories
app.get('/api/categories', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('categories')
            .select('*')
            .order('nom');
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Routes commandes
app.get('/api/commandes', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('commandes')
            .select('*, users(nom, prenom, email, telephone)')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/commandes', async (req, res) => {
    try {
        // Créer la commande
        const { data: commande, error: errorCommande } = await supabase
            .from('commandes')
            .insert([{
                user_id: req.body.user_id,
                total: req.body.total,
                nom_client: req.body.nom_client,
                telephone_client: req.body.telephone_client,
                adresse_livraison: req.body.adresse_livraison
            }])
            .select()
            .single();
        
        if (errorCommande) throw errorCommande;
        
        // Ajouter les détails de commande
        const details = req.body.items.map(item => ({
            commande_id: commande.id,
            produit_id: item.produit_id,
            quantite: item.quantite,
            prix_unitaire: item.prix_unitaire
        }));
        
        const { error: errorDetails } = await supabase
            .from('commande_details')
            .insert(details);
        
        if (errorDetails) throw errorDetails;
        
        // Mettre à jour les ventes des produits
        for (const item of req.body.items) {
            await supabase.rpc('increment_ventes', { 
                produit_id: item.produit_id, 
                quantite: item.quantite 
            });
        }
        
        res.json(commande);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/commandes/:id/statut', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('commandes')
            .update({ statut: req.body.statut })
            .eq('id', req.params.id)
            .select();
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Routes forum
app.get('/api/forum', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('forum_questions')
            .select('*, users(nom, prenom)')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/forum', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('forum_questions')
            .insert([{
                user_id: req.body.user_id,
                question: req.body.question
            }])
            .select();
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/forum/:id/repondre', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('forum_questions')
            .update({ 
                reponse: req.body.reponse,
                est_repondu: true
            })
            .eq('id', req.params.id)
            .select();
        
        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Routes statistiques
app.get('/api/stats/ventes', async (req, res) => {
    try {
        // Ventes des 6 derniers mois
        const { data, error } = await supabase
            .from('commandes')
            .select('total, created_at')
            .gte('created_at', new Date(Date.now() - 180*24*60*60*1000).toISOString())
            .order('created_at');
        
        if (error) throw error;
        
        // Regrouper par mois
        const ventesMois = {};
        data.forEach(commande => {
            const mois = new Date(commande.created_at).toLocaleDateString('fr-FR', { month: 'short' });
            ventesMois[mois] = (ventesMois[mois] || 0) + parseFloat(commande.total);
        });
        
        res.json(ventesMois);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/stats/categories', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('produits')
            .select('ventes, categories(nom)');
        
        if (error) throw error;
        
        // Regrouper par catégorie
        const ventesCategories = {};
        data.forEach(produit => {
            const cat = produit.categories?.nom || 'Sans catégorie';
            ventesCategories[cat] = (ventesCategories[cat] || 0) + produit.ventes;
        });
        
        res.json(ventesCategories);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/stats/dashboard', async (req, res) => {
    try {
        // Total des ventes
        const { data: commandes } = await supabase
            .from('commandes')
            .select('total');
        const totalVentes = commandes.reduce((sum, c) => sum + parseFloat(c.total), 0);
        
        // Nombre de produits
        const { count: nbProduits } = await supabase
            .from('produits')
            .select('*', { count: 'exact', head: true });
        
        // Nombre de commandes
        const { count: nbCommandes } = await supabase
            .from('commandes')
            .select('*', { count: 'exact', head: true });
        
        // Produit le plus vendu
        const { data: topProduit } = await supabase
            .from('produits')
            .select('nom, ventes')
            .order('ventes', { ascending: false })
            .limit(1)
            .single();
        
        res.json({
            totalVentes,
            nbProduits,
            nbCommandes,
            topProduit
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Routes statistiques
app.get('/api/stats/ventes', async (req, res) => {
    try {
        // Ventes des 6 derniers mois
        const { data, error } = await supabase
            .from('commandes')
            .select('total, created_at')
            .gte('created_at', new Date(Date.now() - 180*24*60*60*1000).toISOString())
            .order('created_at');
        
        if (error) throw error;
        
        // Regrouper par mois
        const ventesMois = {};
        data.forEach(commande => {
            const mois = new Date(commande.created_at).toLocaleDateString('fr-FR', { month: 'short' });
            ventesMois[mois] = (ventesMois[mois] || 0) + parseFloat(commande.total);
        });
        
        res.json(ventesMois);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/stats/categories', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('produits')
            .select('ventes, categories(nom)');
        
        if (error) throw error;
        
        // Regrouper par catégorie
        const ventesCategories = {};
        data.forEach(produit => {
            const cat = produit.categories?.nom || 'Sans catégorie';
            ventesCategories[cat] = (ventesCategories[cat] || 0) + produit.ventes;
        });
        
        res.json(ventesCategories);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/stats/dashboard', async (req, res) => {
    try {
        // Total des ventes
        const { data: commandes } = await supabase
            .from('commandes')
            .select('total');
        const totalVentes = commandes.reduce((sum, c) => sum + parseFloat(c.total), 0);
        
        // Nombre de produits
        const { count: nbProduits } = await supabase
            .from('produits')
            .select('*', { count: 'exact', head: true });
        
        // Nombre de commandes
        const { count: nbCommandes } = await supabase
            .from('commandes')
            .select('*', { count: 'exact', head: true });
        
        // Produit le plus vendu
        const { data: topProduit } = await supabase
            .from('produits')
            .select('nom, ventes')
            .order('ventes', { ascending: false })
            .limit(1)
            .single();
        
        res.json({
            totalVentes,
            nbProduits,
            nbCommandes,
            topProduit
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Route d'inscription avec upload de photo
app.post('/api/auth/register', upload.single('photo'), async (req, res) => {
    try {
        const { email, password, nom, prenom, telephone } = req.body;
        
        // Hasher le mot de passe
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Préparer les données utilisateur
        const userData = {
            email,
            password: hashedPassword,
            nom,
            prenom,
            telephone: telephone || null,
            photo_profil: req.file ? req.file.filename : null
        };
        
        const { data, error } = await supabase
            .from('users')
            .insert([userData])
            .select();
        
        if (error) {
            // Supprimer l'image si l'insertion a échoué
            if (req.file) {
                fs.unlinkSync(path.join(uploadsDir, req.file.filename));
            }
            
            if (error.code === '23505') { // Email déjà existant
                return res.status(400).json({ field: 'emailInscription', error: 'Cet email est déjà utilisé' });
            }
            throw error;
        }
        
        res.json({ success: true, user: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Route de connexion avec vérification bcrypt
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Récupérer l'utilisateur par email
        const { data: users, error } = await supabase
            .from('users')
            .select('*')
            .eq('email', email);
        
        if (error) throw error;
        
        if (!users || users.length === 0) {
            return res.status(401).json({ field: 'email', error: 'Email ou mot de passe incorrect' });
        }
        
        const user = users[0];
        
        // Vérifier si l'utilisateur est bloqué
        if (user.is_blocked) {
            return res.status(403).json({ field: 'email', error: 'Votre compte a été bloqué' });
        }
        
        // Vérifier le mot de passe avec bcrypt
        const passwordMatch = await bcrypt.compare(password, user.password);
        
        if (!passwordMatch) {
            return res.status(401).json({ field: 'password', error: 'Email ou mot de passe incorrect' });
        }
        
        // Supprimer le mot de passe de la réponse
        delete user.password;
        
        res.json({ success: true, user });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Route de création de produit avec upload d'image
app.post('/api/produits/create', upload.single('image'), async (req, res) => {
    try {
        const { nom, description, prix, prix_promo, quantite_stock, categorie_id, est_limite, est_promo } = req.body;
        
        // Validation des prix (minimum 25 FCFA)
        if (parseFloat(prix) < 25) {
            return res.status(400).json({ error: 'Le prix minimum est de 25 FCFA' });
        }
        
        if (prix_promo && parseFloat(prix_promo) < 25) {
            return res.status(400).json({ error: 'Le prix promo minimum est de 25 FCFA' });
        }
        
        const produitData = {
            nom,
            description,
            prix: parseFloat(prix),
            prix_promo: prix_promo ? parseFloat(prix_promo) : null,
            quantite_stock: parseInt(quantite_stock),
            categorie_id: parseInt(categorie_id),
            image_url: req.file ? req.file.filename : null,
            est_limite: est_limite === 'true',
            est_promo: est_promo === 'true'
        };
        
        const { data, error } = await supabase
            .from('produits')
            .insert([produitData])
            .select();
        
        if (error) {
            // Supprimer l'image si l'insertion a échoué
            if (req.file) {
                fs.unlinkSync(path.join(uploadsDir, req.file.filename));
            }
            throw error;
        }
        
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Route de modification de produit
app.put('/api/produits/:id', upload.single('image'), async (req, res) => {
    try {
        const produitId = req.params.id;
        const { nom, description, prix, prix_promo, quantite_stock, categorie_id, est_limite, est_promo } = req.body;
        
        console.log('📝 Modification produit ID:', produitId);
        console.log('📦 Données reçues:', req.body);
        
        // Validation des prix (minimum 25 FCFA)
        if (parseFloat(prix) < 25) {
            console.log('❌ Prix trop bas:', prix);
            return res.status(400).json({ error: 'Le prix minimum est de 25 FCFA' });
        }
        
        if (prix_promo && parseFloat(prix_promo) < 25) {
            console.log('❌ Prix promo trop bas:', prix_promo);
            return res.status(400).json({ error: 'Le prix promo minimum est de 25 FCFA' });
        }
        
        // Récupérer l'ancien produit pour supprimer l'ancienne image si nécessaire
        const { data: oldProduit } = await supabase
            .from('produits')
            .select('image_url')
            .eq('id', produitId)
            .single();
        
        const produitData = {
            nom,
            description,
            prix: parseFloat(prix),
            prix_promo: prix_promo && prix_promo !== '' ? parseFloat(prix_promo) : null,
            quantite_stock: parseInt(quantite_stock),
            categorie_id: parseInt(categorie_id),
            est_limite: est_limite === 'true',
            est_promo: est_promo === 'true'
        };
        
        console.log('💾 Données à enregistrer:', produitData);
        
        // Mettre à jour l'image seulement si une nouvelle est fournie
        if (req.file) {
            produitData.image_url = req.file.filename;
            console.log('🖼️ Nouvelle image:', req.file.filename);
            
            // Supprimer l'ancienne image si elle existe et n'est pas une URL externe
            if (oldProduit && oldProduit.image_url && !oldProduit.image_url.startsWith('http')) {
                const oldImagePath = path.join(uploadsDir, oldProduit.image_url);
                if (fs.existsSync(oldImagePath)) {
                    fs.unlinkSync(oldImagePath);
                    console.log('🗑️ Ancienne image supprimée');
                }
            }
        }
        
        const { data, error } = await supabase
            .from('produits')
            .update(produitData)
            .eq('id', produitId)
            .select();
        
        if (error) {
            console.error('❌ Erreur Supabase:', error);
            // Supprimer la nouvelle image si la mise à jour a échoué
            if (req.file) {
                fs.unlinkSync(path.join(uploadsDir, req.file.filename));
            }
            throw error;
        }
        
        console.log('✅ Produit modifié avec succès:', data);
        res.json(data);
    } catch (error) {
        console.error('💥 Exception:', error);
        res.status(500).json({ error: error.message });
    }
});

// Démarrage du serveur
app.listen(PORT,'0.0.0.0', () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});
