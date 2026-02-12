// Configuration depuis config.js
const SUPABASE_URL = CONFIG.SUPABASE_URL;
const SUPABASE_KEY = CONFIG.SUPABASE_KEY;
const ADMIN_WHATSAPP = CONFIG.ADMIN_WHATSAPP;

// État de l'application
let utilisateurActuel = null;
let panier = JSON.parse(localStorage.getItem('panier')) || [];
let produits = [];
let categories = [];
let filtreActuel = 'tous';
let placeholderIndex = 0;
let chartVentes = null;
let chartCategories = null;
const placeholders = [
    "Rechercher des vêtements...",
    "Rechercher des chaussures...",
    "Rechercher de l'électronique...",
    "Rechercher des accessoires...",
    "Rechercher des produits..."
];

// Initialisation au chargement
document.addEventListener('DOMContentLoaded', () => {
    chargerCategories();
    chargerProduits();
    chargerQuestionsForum();
    verifierConnexion();
    mettreAJourPanier();
    chargerTheme();
    animerPlaceholder();
    
    // Écouter les changements de nom de fichier
    document.getElementById('imageProduit')?.addEventListener('change', (e) => {
        document.getElementById('imageFileName').textContent = e.target.files[0]?.name || '';
    });
    
    document.getElementById('photoInscription')?.addEventListener('change', (e) => {
        document.getElementById('photoFileName').textContent = e.target.files[0]?.name || '';
    });
    
    document.getElementById('modifImageProduit')?.addEventListener('change', (e) => {
        document.getElementById('modifImageFileName').textContent = e.target.files[0]?.name || '';
    });
    
    // Event listener pour le formulaire de modification de produit
    const formModif = document.getElementById('formModifierProduit');
    if (formModif) {
        formModif.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const produitId = document.getElementById('modifProduitId').value;
            
            console.log('🔄 Modification produit ID:', produitId);
            
            // Validation des prix
            const prix = parseFloat(document.getElementById('modifPrixProduit').value);
            const prixPromo = document.getElementById('modifPrixPromoProduit').value;
            
            if (prix < 25) {
                afficherNotification('Le prix minimum est de 25 FCFA', 'error');
                return;
            }
            
            if (prixPromo && parseFloat(prixPromo) < 25) {
                afficherNotification('Le prix promo minimum est de 25 FCFA', 'error');
                return;
            }
            
            const formData = new FormData();
            formData.append('nom', document.getElementById('modifNomProduit').value);
            formData.append('description', document.getElementById('modifDescProduit').value);
            formData.append('prix', prix);
            formData.append('prix_promo', prixPromo || '');
            formData.append('quantite_stock', document.getElementById('modifStockProduit').value);
            formData.append('categorie_id', document.getElementById('modifCategorieProduit').value);
            formData.append('est_limite', document.getElementById('modifEstLimite').checked ? 'true' : 'false');
            formData.append('est_promo', document.getElementById('modifEstPromo').checked ? 'true' : 'false');
            
            const imageFile = document.getElementById('modifImageProduit').files[0];
            if (imageFile) {
                formData.append('image', imageFile);
            }
            
            try {
                console.log('📤 Envoi requête vers /api/produits/' + produitId);
                
                const response = await fetch(`/api/produits/${produitId}`, {
                    method: 'PUT',
                    body: formData
                });
                
                console.log('📥 Réponse status:', response.status);
                
                if (response.ok) {
                    const result = await response.json();
                    console.log('✅ Produit modifié:', result);
                    
                    afficherNotification('Produit modifié avec succès!', 'success');
                    fermerModalModifier();
                    await chargerProduits();
                    await chargerListeProduits();
                } else {
                    const error = await response.json();
                    console.error('❌ Erreur serveur:', error);
                    afficherNotification(error.error || 'Erreur lors de la modification', 'error');
                }
            } catch (error) {
                console.error('💥 Erreur modification:', error);
                afficherNotification('Erreur lors de la modification', 'error');
            }
        });
    }
});

// ============= NOTIFICATIONS TOAST =============

function afficherNotification(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };
    
    toast.innerHTML = `
        <i class="fas ${icons[type]} toast-icon"></i>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    container.appendChild(toast);
    
    // Retirer automatiquement après 5 secondes
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

// ============= GESTION DES SECTIONS =============

function afficherSection(nom) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById(nom).classList.add('active');
    
    // Fermer le menu mobile si ouvert
    document.getElementById('navLinks').classList.remove('active');
    
    // Recharger les données selon la section
    if (nom === 'produits') chargerProduits();
    if (nom === 'forum') chargerQuestionsForum();
    if (nom === 'admin' && utilisateurActuel?.is_admin) {
        chargerDonneesAdmin();
    }
}

function toggleMenu() {
    document.getElementById('navLinks').classList.toggle('active');
}

// ============= GESTION DU THÈME =============

function changerTheme(theme) {
    document.body.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    document.getElementById('themeMenu').style.display = 'none';
    afficherNotification('Thème changé avec succès', 'success');
}

function chargerTheme() {
    const theme = localStorage.getItem('theme') || 'orange'; // Thème par défaut Orange
    document.body.setAttribute('data-theme', theme);
}

function toggleThemeMenu() {
    const menu = document.getElementById('themeMenu');
    menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
}

// ============= PLACEHOLDER ANIMÉ =============

function animerPlaceholder() {
    const input = document.getElementById('searchInput');
    setInterval(() => {
        placeholderIndex = (placeholderIndex + 1) % placeholders.length;
        input.placeholder = placeholders[placeholderIndex];
    }, 3000);
}

// ============= CHARGEMENT DES CATÉGORIES =============

async function chargerCategories() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/categories`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        categories = await response.json();
        
        // Remplir les selects de catégories
        const selects = ['categorieFilter', 'categorieFilter2', 'categorieProduit'];
        selects.forEach(id => {
            const select = document.getElementById(id);
            if (select) {
                select.innerHTML = id.includes('Filter') ? '<option value="">Toutes les catégories</option>' : '<option value="">Sélectionner une catégorie</option>';
                categories.forEach(cat => {
                    select.innerHTML += `<option value="${cat.id}">${cat.nom}</option>`;
                });
            }
        });
    } catch (error) {
        console.error('Erreur chargement catégories:', error);
    }
}

// ============= CHARGEMENT DES PRODUITS =============

async function chargerProduits() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/produits?select=*,categories(nom)`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        produits = await response.json();
        afficherProduits(produits);
        afficherCarrousels();
    } catch (error) {
        console.error('Erreur chargement produits:', error);
        afficherProduitsDemo();
    }
}

// ============= AFFICHAGE DES PRODUITS =============

function afficherProduits(listeProduits) {
    const grids = ['produitsGrid', 'produitsGrid2'];
    grids.forEach(gridId => {
        const grid = document.getElementById(gridId);
        if (!grid) return;
        
        grid.innerHTML = '';
        listeProduits.forEach(produit => {
            const card = creerCarteProduit(produit);
            grid.appendChild(card);
        });
    });
}

// Créer une carte produit
function creerCarteProduit(produit) {
    const div = document.createElement('div');
    div.className = 'produit-card';
    
    const prixAffiche = produit.prix_promo || produit.prix;
    const badges = [];
    if (produit.est_promo) badges.push('<span class="produit-badge"><i class="fas fa-tag"></i> PROMO</span>');
    if (produit.est_limite) badges.push('<span class="produit-badge"><i class="fas fa-star"></i> LIMITÉ</span>');
    
    // Gérer l'URL de l'image (locale ou en ligne)
    const imageUrl = produit.image_url?.startsWith('http') 
        ? produit.image_url 
        : `uploads/${produit.image_url}` || 'https://via.placeholder.com/280x200';
    
    div.innerHTML = `
        <img src="${imageUrl}" alt="${produit.nom}" onerror="this.src='https://via.placeholder.com/280x200'">
        <h3>${produit.nom}</h3>
        <p>${produit.description?.substring(0, 100)}...</p>
        <div>${badges.join('')}</div>
        <div class="produit-prix">
            ${prixAffiche} FCFA
            ${produit.prix_promo ? `<span class="prix-original">${produit.prix} FCFA</span>` : ''}
        </div>
        <div class="produit-actions">
            <button class="btn-panier" onclick="ajouterPanier(${produit.id})">
                <i class="fas fa-cart-plus"></i> Panier
            </button>
            <button class="btn-commander" onclick="commanderWhatsApp(${produit.id})">
                <i class="fab fa-whatsapp"></i> Commander
            </button>
        </div>
    `;
    
    return div;
}

// ============= CARROUSEL MOBILE =============

function afficherCarrousels() {
    // Mélanger les produits aléatoirement
    const produitsAleatoires = [...produits].sort(() => Math.random() - 0.5);
    
    // Carrousel 1: 8 premiers produits
    const carrousel1 = document.getElementById('carrouselProduits1');
    if (carrousel1) {
        carrousel1.innerHTML = '';
        produitsAleatoires.slice(0, 8).forEach(produit => {
            carrousel1.appendChild(creerItemCarrousel(produit));
        });
    }
    
    // Carrousel 2: 8 suivants
    const carrousel2 = document.getElementById('carrouselProduits2');
    if (carrousel2) {
        carrousel2.innerHTML = '';
        produitsAleatoires.slice(8, 16).forEach(produit => {
            carrousel2.appendChild(creerItemCarrousel(produit));
        });
    }
}

function creerItemCarrousel(produit) {
    const div = document.createElement('div');
    div.className = 'carrousel-item';
    
    const prixAffiche = produit.prix_promo || produit.prix;
    const imageUrl = produit.image_url?.startsWith('http') 
        ? produit.image_url 
        : `uploads/${produit.image_url}` || 'https://via.placeholder.com/200x150';
    
    div.innerHTML = `
        <img src="${imageUrl}" alt="${produit.nom}" onerror="this.src='https://via.placeholder.com/200x150'">
        <h4>${produit.nom}</h4>
        <p style="font-weight:bold; color:var(--primary-color)">${prixAffiche} FCFA</p>
        <button class="btn-panier" onclick="ajouterPanier(${produit.id})" style="width:100%; padding:0.5rem;">
            <i class="fas fa-cart-plus"></i> Ajouter
        </button>
    `;
    
    return div;
}

// ============= FILTRES =============

function filtrerProduits(type) {
    filtreActuel = type;
    let produitsFiltres = produits;
    
    switch(type) {
        case 'promo':
            produitsFiltres = produits.filter(p => p.est_promo);
            break;
        case 'limite':
            produitsFiltres = produits.filter(p => p.est_limite);
            break;
        case 'populaire':
            produitsFiltres = produits.sort((a, b) => b.ventes - a.ventes);
            break;
    }
    
    afficherProduits(produitsFiltres);
}

function filtrerParCategorie() {
    const catId = document.getElementById('categorieFilter')?.value || document.getElementById('categorieFilter2')?.value;
    if (!catId) {
        afficherProduits(produits);
        return;
    }
    const produitsFiltres = produits.filter(p => p.categorie_id == catId);
    afficherProduits(produitsFiltres);
}

function rechercher() {
    const terme = document.getElementById('searchInput').value.toLowerCase();
    if (!terme) {
        afficherProduits(produits);
        return;
    }
    const produitsFiltres = produits.filter(p => 
        p.nom.toLowerCase().includes(terme) || 
        p.description?.toLowerCase().includes(terme)
    );
    afficherProduits(produitsFiltres);
}

// Ajouter recherche en temps réel
document.getElementById('searchInput')?.addEventListener('input', rechercher);

// ============= TOGGLE PASSWORD VISIBILITY =============

function togglePassword(fieldId) {
    const field = document.getElementById(fieldId);
    const icon = document.getElementById(fieldId + '-icon');
    
    if (field.type === 'password') {
        field.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        field.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

// ============= GESTION DU PANIER =============

function ajouterPanier(produitId) {
    const produit = produits.find(p => p.id === produitId);
    if (!produit) return;
    
    const itemPanier = panier.find(item => item.id === produitId);
    if (itemPanier) {
        itemPanier.quantite++;
    } else {
        panier.push({
            id: produit.id,
            nom: produit.nom,
            prix: produit.prix_promo || produit.prix,
            quantite: 1,
            image: produit.image_url
        });
    }
    
    localStorage.setItem('panier', JSON.stringify(panier));
    mettreAJourPanier();
    afficherNotification('Produit ajouté au panier!', 'success');
}

function mettreAJourPanier() {
    const count = panier.reduce((total, item) => total + item.quantite, 0);
    document.getElementById('panierCount').textContent = count;
}

function afficherPanier() {
    document.getElementById('modalPanier').style.display = 'block';
    const container = document.getElementById('panierItems');
    container.innerHTML = '';
    
    if (panier.length === 0) {
        container.innerHTML = '<p style="text-align:center; padding:2rem;">Votre panier est vide</p>';
        document.getElementById('panierTotal').textContent = '0';
        return;
    }
    
    let total = 0;
    panier.forEach((item, index) => {
        total += item.prix * item.quantite;
        container.innerHTML += `
            <div class="panier-item">
                <div>
                    <strong>${item.nom}</strong><br>
                    ${item.prix} FCFA x ${item.quantite}
                </div>
                <div>
                    <button onclick="modifierQuantite(${index}, -1)"><i class="fas fa-minus"></i></button>
                    <span style="margin: 0 1rem;">${item.quantite}</span>
                    <button onclick="modifierQuantite(${index}, 1)"><i class="fas fa-plus"></i></button>
                    <button onclick="retirerDuPanier(${index})" style="margin-left:1rem; color:red;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    });
    
    document.getElementById('panierTotal').textContent = total;
}

function fermerPanier() {
    document.getElementById('modalPanier').style.display = 'none';
}

function modifierQuantite(index, delta) {
    panier[index].quantite += delta;
    if (panier[index].quantite <= 0) {
        panier.splice(index, 1);
    }
    localStorage.setItem('panier', JSON.stringify(panier));
    mettreAJourPanier();
    afficherPanier();
}

function retirerDuPanier(index) {
    panier.splice(index, 1);
    localStorage.setItem('panier', JSON.stringify(panier));
    mettreAJourPanier();
    afficherPanier();
    afficherNotification('Produit retiré du panier', 'info');
}

// ============= COMMANDE WHATSAPP =============

function commanderWhatsApp(produitId) {
    const produit = produits.find(p => p.id === produitId);
    if (!produit) return;
    
    const message = `Bonjour, je souhaite commander:\n${produit.nom}\nPrix: ${produit.prix_promo || produit.prix} FCFA`;
    const url = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
}

function passerCommande() {
    if (panier.length === 0) {
        afficherNotification('Votre panier est vide!', 'warning');
        return;
    }
    
    let message = 'Bonjour, je souhaite commander:\n\n';
    let total = 0;
    
    panier.forEach(item => {
        message += `${item.nom} x${item.quantite} = ${item.prix * item.quantite} FCFA\n`;
        total += item.prix * item.quantite;
    });
    
    message += `\nTotal: ${total} FCFA`;
    
    const url = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
    
    // Sauvegarder la commande si connecté
    if (utilisateurActuel) {
        sauvegarderCommande(total);
    }
}

// Sauvegarder commande en base
async function sauvegarderCommande(total) {
    try {
        // Créer la commande
        const responseCommande = await fetch(`${SUPABASE_URL}/rest/v1/commandes`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                user_id: utilisateurActuel.id,
                total: total,
                statut: 'en_attente'
            })
        });
        
        if (responseCommande.ok) {
            const commande = await responseCommande.json();
            
            // Ajouter les détails de commande
            const details = panier.map(item => ({
                commande_id: commande[0].id,
                produit_id: item.id,
                quantite: item.quantite,
                prix_unitaire: item.prix
            }));
            
            await fetch(`${SUPABASE_URL}/rest/v1/commande_details`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(details)
            });
            
            panier = [];
            localStorage.removeItem('panier');
            mettreAJourPanier();
            fermerPanier();
            afficherNotification('Commande enregistrée avec succès!', 'success');
        }
    } catch (error) {
        console.error('Erreur sauvegarde commande:', error);
    }
}

// ============= AUTHENTIFICATION =============

function afficherInscription() {
    document.querySelector('#connexion .auth-container').style.display = 'none';
    document.getElementById('inscriptionContainer').style.display = 'block';
}

function afficherConnexion() {
    document.querySelector('#connexion .auth-container').style.display = 'block';
    document.getElementById('inscriptionContainer').style.display = 'none';
}

// Connexion
document.getElementById('formConnexion').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('emailConnexion').value;
    const password = document.getElementById('passwordConnexion').value;
    
    // Réinitialiser les erreurs
    document.querySelectorAll('.error-message').forEach(el => el.remove());
    document.querySelectorAll('input.error').forEach(el => el.classList.remove('error'));
    
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });
        
        const result = await response.json();
        
        if (response.ok && result.success) {
            utilisateurActuel = result.user;
            localStorage.setItem('utilisateur', JSON.stringify(utilisateurActuel));
            mettreAJourInterface();
            afficherSection('accueil');
            afficherNotification(`Bienvenue ${result.user.prenom}!`, 'success');
        } else {
            // Afficher les erreurs dans les champs
            if (result.field === 'email') {
                afficherErreurChamp('emailConnexion', result.error);
            } else if (result.field === 'password') {
                afficherErreurChamp('passwordConnexion', result.error);
            } else {
                afficherErreurChamp('emailConnexion', result.error);
                afficherErreurChamp('passwordConnexion', result.error);
            }
            afficherNotification(result.error, 'error');
        }
    } catch (error) {
        console.error('Erreur connexion:', error);
        afficherNotification('Erreur de connexion au serveur', 'error');
    }
});

// Inscription
document.getElementById('formInscription').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Réinitialiser les erreurs
    document.querySelectorAll('.error-message').forEach(el => el.remove());
    document.querySelectorAll('input.error').forEach(el => el.classList.remove('error'));
    
    const formData = new FormData();
    formData.append('email', document.getElementById('emailInscription').value);
    formData.append('password', document.getElementById('passwordInscription').value);
    formData.append('nom', document.getElementById('nomInscription').value);
    formData.append('prenom', document.getElementById('prenomInscription').value);
    formData.append('telephone', document.getElementById('telephoneInscription').value);
    
    const photoFile = document.getElementById('photoInscription').files[0];
    if (photoFile) {
        formData.append('photo', photoFile);
    }
    
    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (response.ok) {
            afficherNotification('Inscription réussie! Vous pouvez vous connecter.', 'success');
            afficherConnexion();
            document.getElementById('formInscription').reset();
        } else {
            if (result.field) {
                afficherErreurChamp(result.field, result.error);
            }
            afficherNotification(result.error || 'Erreur lors de l\'inscription', 'error');
        }
    } catch (error) {
        console.error('Erreur inscription:', error);
        afficherNotification('Erreur lors de l\'inscription', 'error');
    }
});

function afficherErreurChamp(champId, message) {
    const champ = document.getElementById(champId);
    champ.classList.add('error');
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
    champ.parentNode.insertBefore(errorDiv, champ.nextSibling);
}

function verifierConnexion() {
    const user = localStorage.getItem('utilisateur');
    if (user) {
        utilisateurActuel = JSON.parse(user);
        mettreAJourInterface();
    }
}

function mettreAJourInterface() {
    if (utilisateurActuel) {
        document.getElementById('connexionBtn').style.display = 'none';
        const userInfo = document.getElementById('userInfo');
        userInfo.style.display = 'flex';
        
        // Afficher photo et prénom
        const userPhoto = document.getElementById('userPhoto');
        const userPrenom = document.getElementById('userPrenom');
        
        if (utilisateurActuel.photo_profil) {
            userPhoto.src = `uploads/${utilisateurActuel.photo_profil}`;
            userPhoto.style.display = 'block';
        } else {
            userPhoto.style.display = 'none';
        }
        
        userPrenom.textContent = utilisateurActuel.prenom;
        
        // Ajouter le lien admin si admin ou sous-admin
        if (utilisateurActuel.is_admin || utilisateurActuel.permissions) {
            const navLinks = document.getElementById('navLinks');
            if (!document.getElementById('adminLink')) {
                const adminLink = document.createElement('a');
                adminLink.id = 'adminLink';
                adminLink.href = '#';
                adminLink.onclick = () => afficherSection('admin');
                adminLink.innerHTML = '<i class="fas fa-user-shield"></i> Admin';
                navLinks.insertBefore(adminLink, userInfo);
            }
        }
    }
}

function deconnexion() {
    localStorage.removeItem('utilisateur');
    utilisateurActuel = null;
    afficherNotification('Déconnexion réussie', 'success');
    setTimeout(() => location.reload(), 500);
}


// ============= FORUM =============

document.getElementById('formQuestion').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!utilisateurActuel) {
        afficherNotification('Veuillez vous connecter pour poser une question', 'warning');
        return;
    }
    
    // Vérifier si l'utilisateur est bloqué du forum
    if (utilisateurActuel.forum_blocked) {
        afficherNotification('Vous avez été bloqué du forum', 'error');
        return;
    }
    
    const question = document.getElementById('questionTexte').value;
    
    try {
        await fetch(`${SUPABASE_URL}/rest/v1/forum_questions`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                user_id: utilisateurActuel.id,
                question: question
            })
        });
        
        document.getElementById('questionTexte').value = '';
        chargerQuestionsForum();
        afficherNotification('Question envoyée!', 'success');
    } catch (error) {
        console.error('Erreur envoi question:', error);
        afficherNotification('Erreur lors de l\'envoi', 'error');
    }
});

async function chargerQuestionsForum() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/forum_questions?select=*,users(nom,prenom)&order=created_at.desc`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        const questions = await response.json();
        const container = document.getElementById('listeQuestions');
        container.innerHTML = '';
        
        questions.forEach(q => {
            container.innerHTML += `
                <div class="question-item">
                    <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.5rem;">
                        <i class="fas fa-user-circle" style="font-size:1.5rem; color:var(--primary-color)"></i>
                        <strong>${q.users?.prenom || 'Anonyme'} ${q.users?.nom || ''}</strong>
                        <span style="margin-left:auto; font-size:0.85rem; color:#666;">
                            ${new Date(q.created_at).toLocaleDateString()}
                        </span>
                    </div>
                    <p style="background:#f5f5f5; padding:1rem; border-radius:8px; max-width:80%;">
                        ${q.question}
                    </p>
                    ${q.reponse ? `
                        <div class="reponse">
                            <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.5rem;">
                                <i class="fas fa-user-shield" style="color:var(--primary-color)"></i>
                                <strong>Administrateur</strong>
                            </div>
                            <p>${q.reponse}</p>
                        </div>
                    ` : ''}
                </div>
            `;
        });
    } catch (error) {
        console.error('Erreur chargement forum:', error);
    }
}

// ============= ADMIN - GESTION =============

function afficherOngletAdmin(onglet) {
    // Arrêter l'actualisation des stats si on quitte l'onglet stats
    if (onglet !== 'stats') {
        arreterActualisationStats();
    }
    
    document.querySelectorAll('.admin-content').forEach(c => c.style.display = 'none');
    const capitalizedOnglet = onglet.charAt(0).toUpperCase() + onglet.slice(1);
    document.getElementById(`admin${capitalizedOnglet}`).style.display = 'block';
    
    if (onglet === 'stats') {
        demarrerActualisationStats();
    }
    if (onglet === 'commandes') chargerCommandes();
    if (onglet === 'forum') chargerQuestionsAdmin();
    if (onglet === 'produits') chargerListeProduits();
    if (onglet === 'utilisateurs') chargerUtilisateurs();
}

// Ajouter un produit
document.getElementById('formProduit').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Validation des prix
    const prix = parseFloat(document.getElementById('prixProduit').value);
    const prixPromo = document.getElementById('prixPromoProduit').value;
    
    if (prix < 25) {
        afficherNotification('Le prix minimum est de 25 FCFA', 'error');
        return;
    }
    
    if (prixPromo && parseFloat(prixPromo) < 25) {
        afficherNotification('Le prix promo minimum est de 25 FCFA', 'error');
        return;
    }
    
    const formData = new FormData();
    formData.append('nom', document.getElementById('nomProduit').value);
    formData.append('description', document.getElementById('descProduit').value);
    formData.append('prix', prix);
    formData.append('prix_promo', prixPromo || null);
    formData.append('quantite_stock', document.getElementById('stockProduit').value);
    formData.append('categorie_id', document.getElementById('categorieProduit').value);
    formData.append('est_limite', document.getElementById('estLimite').checked);
    formData.append('est_promo', document.getElementById('estPromo').checked);
    
    const imageFile = document.getElementById('imageProduit').files[0];
    if (imageFile) {
        formData.append('image', imageFile);
    }
    
    try {
        const response = await fetch('/api/produits/create', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            afficherNotification('Produit ajouté avec succès!', 'success');
            e.target.reset();
            document.getElementById('imageFileName').textContent = '';
            chargerProduits();
            chargerListeProduits();
        } else {
            const error = await response.json();
            afficherNotification(error.error || 'Erreur lors de l\'ajout du produit', 'error');
        }
    } catch (error) {
        console.error('Erreur ajout produit:', error);
        afficherNotification('Erreur lors de l\'ajout du produit', 'error');
    }
});

// Charger la liste des produits pour l'admin
async function chargerListeProduits() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/produits?select=*,categories(nom)&order=created_at.desc`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        const produits = await response.json();
        const container = document.getElementById('listeProduits');
        container.innerHTML = '';
        
        produits.forEach(p => {
            const imageUrl = p.image_url?.startsWith('http') ? p.image_url : `uploads/${p.image_url}`;
            container.innerHTML += `
                <div class="question-item" style="display:flex; gap:1rem; align-items:center;">
                    <img src="${imageUrl}" alt="${p.nom}" style="width:80px; height:80px; object-fit:cover; border-radius:8px;" onerror="this.src='https://via.placeholder.com/80'">
                    <div style="flex:1;">
                        <strong>${p.nom}</strong>
                        <p style="font-size:0.9rem; color:#666;">${p.description?.substring(0, 80)}...</p>
                        <p style="font-weight:bold; color:var(--primary-color);">${p.prix} FCFA</p>
                    </div>
                    <div style="display:flex; gap:0.5rem;">
                        <button onclick="modifierProduit(${p.id})" style="padding:0.5rem 1rem; background:var(--primary-color); color:white; border:none; border-radius:5px; cursor:pointer;">
                            <i class="fas fa-edit"></i> Modifier
                        </button>
                        <button onclick="supprimerProduit(${p.id})" style="padding:0.5rem 1rem; background:#ef4444; color:white; border:none; border-radius:5px; cursor:pointer;">
                            <i class="fas fa-trash"></i> Supprimer
                        </button>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        console.error('Erreur chargement liste produits:', error);
    }
}

async function supprimerProduit(id) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce produit ?')) return;
    
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/produits?id=eq.${id}`, {
            method: 'DELETE',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        if (response.ok) {
            afficherNotification('Produit supprimé avec succès!', 'success');
            chargerProduits();
            chargerListeProduits();
        }
    } catch (error) {
        console.error('Erreur suppression produit:', error);
        afficherNotification('Erreur lors de la suppression', 'error');
    }
}

function modifierProduit(id) {
    // À implémenter: ouvrir un modal avec le formulaire pré-rempli
    afficherNotification('Fonctionnalité de modification en cours de développement', 'info');
}

// Charger les commandes
async function chargerCommandes() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/commandes?select=*,users(nom,prenom,email,telephone)&order=created_at.desc`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        const commandes = await response.json();
        const container = document.getElementById('listeCommandes');
        container.innerHTML = '';
        
        commandes.forEach(c => {
            const statuts = ['en_attente', 'traitee', 'livree', 'annulee'];
            const couleurs = {
                'en_attente': '#f59e0b',
                'traitee': '#3b82f6',
                'livree': '#10b981',
                'annulee': '#ef4444'
            };
            
            container.innerHTML += `
                <div class="question-item">
                    <div style="display:flex; justify-content:space-between; align-items:start;">
                        <div>
                            <p><strong>Client:</strong> ${c.users?.prenom || ''} ${c.users?.nom || 'Anonyme'}</p>
                            <p><strong>Email:</strong> ${c.users?.email || 'N/A'}</p>
                            <p><strong>Téléphone:</strong> ${c.users?.telephone || 'N/A'}</p>
                            <p><strong>Total:</strong> ${c.total} FCFA</p>
                            <p><strong>Date:</strong> ${new Date(c.created_at).toLocaleDateString()}</p>
                        </div>
                        <div>
                            <select onchange="changerStatutCommande(${c.id}, this.value)" style="padding:0.5rem; border:2px solid ${couleurs[c.statut]}; border-radius:5px; background:white;">
                                ${statuts.map(s => `<option value="${s}" ${s === c.statut ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
                            </select>
                        </div>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        console.error('Erreur chargement commandes:', error);
    }
}

async function changerStatutCommande(id, statut) {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/commandes?id=eq.${id}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ statut: statut })
        });
        
        if (response.ok) {
            afficherNotification('Statut mis à jour', 'success');
        }
    } catch (error) {
        console.error('Erreur changement statut:', error);
    }
}

// Charger les questions pour l'admin
async function chargerQuestionsAdmin() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/forum_questions?select=*,users(nom,prenom,email)&order=created_at.desc`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        const questions = await response.json();
        const container = document.getElementById('listeQuestionsAdmin');
        container.innerHTML = '';
        
        questions.forEach(q => {
            container.innerHTML += `
                <div class="question-item">
                    <p><strong>De:</strong> ${q.users?.prenom || ''} ${q.users?.nom || 'Anonyme'} (${q.users?.email || 'N/A'})</p>
                    <p><strong>Question:</strong> ${q.question}</p>
                    ${q.reponse ? `
                        <p style="background:var(--secondary-color); padding:0.5rem; border-radius:5px; margin:0.5rem 0;">
                            <strong>Votre réponse:</strong> ${q.reponse}
                        </p>
                    ` : ''}
                    <textarea id="reponse${q.id}" placeholder="Votre réponse..." style="width:100%; padding:0.7rem; border:2px solid var(--border-color); border-radius:5px; margin-top:0.5rem;">${q.reponse || ''}</textarea>
                    <button onclick="repondreQuestion(${q.id})" style="margin-top:0.5rem; padding:0.7rem 1.5rem; background:var(--primary-color); color:white; border:none; border-radius:5px; cursor:pointer;">
                        <i class="fas fa-reply"></i> Répondre
                    </button>
                </div>
            `;
        });
    } catch (error) {
        console.error('Erreur chargement questions admin:', error);
    }
}

async function repondreQuestion(id) {
    const reponse = document.getElementById(`reponse${id}`).value;
    if (!reponse) {
        afficherNotification('Veuillez entrer une réponse', 'warning');
        return;
    }
    
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/forum_questions?id=eq.${id}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ 
                reponse: reponse,
                est_repondu: true
            })
        });
        
        if (response.ok) {
            afficherNotification('Réponse envoyée avec succès!', 'success');
            chargerQuestionsAdmin();
            chargerQuestionsForum();
        }
    } catch (error) {
        console.error('Erreur réponse question:', error);
        afficherNotification('Erreur lors de l\'envoi de la réponse', 'error');
    }
}

function chargerDonneesAdmin() {
    afficherOngletAdmin('produits');
}

// Produits démo si pas de connexion BD
function afficherProduitsDemo() {
    const produitsDemo = [
        {id: 1, nom: 'Smartphone XY', description: 'Dernière génération', prix: 350000, image_url: 'https://via.placeholder.com/280x200', est_promo: true, prix_promo: 300000, ventes: 15},
        {id: 2, nom: 'Ordinateur Portable', description: 'Haute performance', prix: 500000, image_url: 'https://via.placeholder.com/280x200', est_limite: true, ventes: 8},
        {id: 3, nom: 'Écouteurs Bluetooth', description: 'Son de qualité', prix: 25000, image_url: 'https://via.placeholder.com/280x200', ventes: 25},
    ];
    produits = produitsDemo;
    afficherProduits(produitsDemo);
    afficherCarrousels();
}
// ============= NOUVELLES FONCTIONS ADMIN =============

// Variables pour la gestion des produits admin
let produitsAdmin = [];
let produitsAdminFiltres = [];

// Charger la liste des produits pour l'admin avec filtres
async function chargerListeProduits() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/produits?select=*,categories(nom)&order=created_at.desc`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        produitsAdmin = await response.json();
        produitsAdminFiltres = produitsAdmin;
        
        // Remplir le select des catégories du filtre
        const selectCat = document.getElementById('categorieFilterAdmin');
        if (selectCat && categories.length > 0) {
            selectCat.innerHTML = '<option value="">Toutes catégories</option>';
            categories.forEach(cat => {
                selectCat.innerHTML += `<option value="${cat.id}">${cat.nom}</option>`;
            });
        }
        
        afficherProduitsAdmin();
    } catch (error) {
        console.error('Erreur chargement liste produits:', error);
    }
}

// Appliquer les filtres et tri sur les produits admin
function appliquerFiltresProduitsAdmin() {
    const recherche = document.getElementById('searchProduitAdmin')?.value.toLowerCase() || '';
    const tri = document.getElementById('triProduitAdmin')?.value || '';
    const categorie = document.getElementById('categorieFilterAdmin')?.value || '';
    const type = document.getElementById('filtreTypeAdmin')?.value || '';
    
    // Filtrer
    produitsAdminFiltres = produitsAdmin.filter(p => {
        const matchRecherche = !recherche || 
            p.nom.toLowerCase().includes(recherche) ||
            p.description?.toLowerCase().includes(recherche) ||
            p.prix.toString().includes(recherche);
        
        const matchCategorie = !categorie || p.categorie_id == categorie;
        
        let matchType = true;
        if (type === 'promo') matchType = p.est_promo;
        if (type === 'limite') matchType = p.est_limite;
        if (type === 'stock_faible') matchType = p.quantite_stock < 10;
        
        return matchRecherche && matchCategorie && matchType;
    });
    
    // Trier
    if (tri === 'nom') {
        produitsAdminFiltres.sort((a, b) => a.nom.localeCompare(b.nom));
    } else if (tri === 'prix_asc') {
        produitsAdminFiltres.sort((a, b) => a.prix - b.prix);
    } else if (tri === 'prix_desc') {
        produitsAdminFiltres.sort((a, b) => b.prix - a.prix);
    } else if (tri === 'date') {
        produitsAdminFiltres.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (tri === 'stock') {
        produitsAdminFiltres.sort((a, b) => a.quantite_stock - b.quantite_stock);
    }
    
    afficherProduitsAdmin();
}

// Afficher les produits dans la liste admin
function afficherProduitsAdmin() {
    const container = document.getElementById('listeProduits');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (produitsAdminFiltres.length === 0) {
        container.innerHTML = '<p style="text-align:center; padding:2rem; color:#666;">Aucun produit trouvé</p>';
        return;
    }
    
    produitsAdminFiltres.forEach(p => {
        const imageUrl = p.image_url?.startsWith('http') ? p.image_url : `uploads/${p.image_url}`;
        const stockClass = p.quantite_stock < 10 ? 'style="color:#ef4444;"' : '';
        
        container.innerHTML += `
            <div class="question-item" style="display:flex; gap:1rem; align-items:center;">
                <img src="${imageUrl}" alt="${p.nom}" style="width:80px; height:80px; object-fit:cover; border-radius:8px;" onerror="this.src='https://via.placeholder.com/80'">
                <div style="flex:1;">
                    <strong>${p.nom}</strong>
                    <p style="font-size:0.9rem; color:#666;">${p.description?.substring(0, 80)}...</p>
                    <p style="font-weight:bold; color:var(--primary-color);">${p.prix} FCFA ${p.prix_promo ? `<span style="text-decoration:line-through; color:#999;">(${p.prix_promo} FCFA)</span>` : ''}</p>
                    <p ${stockClass}>Stock: ${p.quantite_stock}</p>
                    <small>Catégorie: ${p.categories?.nom || 'N/A'}</small>
                </div>
                <div style="display:flex; gap:0.5rem; flex-direction:column;">
                    <button onclick="ouvrirModalModifier(${p.id})" style="padding:0.5rem 1rem; background:var(--primary-color); color:white; border:none; border-radius:5px; cursor:pointer; white-space:nowrap;">
                        <i class="fas fa-edit"></i> Modifier
                    </button>
                    <button onclick="supprimerProduit(${p.id})" style="padding:0.5rem 1rem; background:#ef4444; color:white; border:none; border-radius:5px; cursor:pointer; white-space:nowrap;">
                        <i class="fas fa-trash"></i> Supprimer
                    </button>
                </div>
            </div>
        `;
    });
}

// Écouter les changements sur les filtres
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('searchProduitAdmin')?.addEventListener('input', appliquerFiltresProduitsAdmin);
    document.getElementById('triProduitAdmin')?.addEventListener('change', appliquerFiltresProduitsAdmin);
    document.getElementById('categorieFilterAdmin')?.addEventListener('change', appliquerFiltresProduitsAdmin);
    document.getElementById('filtreTypeAdmin')?.addEventListener('change', appliquerFiltresProduitsAdmin);
    
    document.getElementById('modifImageProduit')?.addEventListener('change', (e) => {
        document.getElementById('modifImageFileName').textContent = e.target.files[0]?.name || '';
    });
});

// ============= MODIFICATION DE PRODUIT EN TEMPS RÉEL =============

function ouvrirModalModifier(produitId) {
    const produit = produitsAdmin.find(p => p.id === produitId);
    if (!produit) return;
    
    // Remplir le formulaire avec les données actuelles
    document.getElementById('modifProduitId').value = produit.id;
    document.getElementById('modifNomProduit').value = produit.nom;
    document.getElementById('modifDescProduit').value = produit.description;
    document.getElementById('modifPrixProduit').value = produit.prix;
    document.getElementById('modifPrixPromoProduit').value = produit.prix_promo || '';
    document.getElementById('modifStockProduit').value = produit.quantite_stock;
    document.getElementById('modifCategorieProduit').value = produit.categorie_id;
    document.getElementById('modifEstLimite').checked = produit.est_limite;
    document.getElementById('modifEstPromo').checked = produit.est_promo;
    
    // Remplir le select des catégories
    const selectCat = document.getElementById('modifCategorieProduit');
    selectCat.innerHTML = '<option value="">Sélectionner une catégorie</option>';
    categories.forEach(cat => {
        selectCat.innerHTML += `<option value="${cat.id}" ${cat.id === produit.categorie_id ? 'selected' : ''}>${cat.nom}</option>`;
    });
    
    // Afficher l'image actuelle
    if (produit.image_url) {
        const imageUrl = produit.image_url.startsWith('http') ? produit.image_url : `uploads/${produit.image_url}`;
        document.getElementById('modifImagePreview').src = imageUrl;
        document.getElementById('modifImagePreview').style.display = 'block';
    }
    
    // Ouvrir la modal
    document.getElementById('modalModifierProduit').style.display = 'block';
}

function fermerModalModifier() {
    document.getElementById('modalModifierProduit').style.display = 'none';
    document.getElementById('formModifierProduit').reset();
    document.getElementById('modifImagePreview').style.display = 'none';
    document.getElementById('modifImageFileName').textContent = '';
}

// ============= GESTION DES UTILISATEURS =============

let utilisateurs = [];
let utilisateursFiltres = [];
let pageActuelleUsers = 1;
let itemsParPageUsers = 10;

async function chargerUtilisateurs() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/users?select=*&order=created_at.desc`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        utilisateurs = await response.json();
        
        // Compter les commandes pour chaque utilisateur
        for (let user of utilisateurs) {
            const responseCommandes = await fetch(`${SUPABASE_URL}/rest/v1/commandes?user_id=eq.${user.id}&select=id`, {
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`
                }
            });
            const commandes = await responseCommandes.json();
            user.nb_commandes = commandes.length;
        }
        
        utilisateursFiltres = utilisateurs;
        afficherUtilisateurs();
    } catch (error) {
        console.error('Erreur chargement utilisateurs:', error);
    }
}

function filtrerUtilisateurs() {
    const recherche = document.getElementById('searchUtilisateur')?.value.toLowerCase() || '';
    
    utilisateursFiltres = utilisateurs.filter(u => {
        return !recherche || 
            u.nom?.toLowerCase().includes(recherche) ||
            u.prenom?.toLowerCase().includes(recherche) ||
            u.email?.toLowerCase().includes(recherche);
    });
    
    pageActuelleUsers = 1;
    afficherUtilisateurs();
}

function afficherUtilisateurs() {
    const container = document.getElementById('listeUtilisateurs');
    if (!container) return;
    
    itemsParPageUsers = parseInt(document.getElementById('paginationUsers')?.value || 10);
    
    const debut = (pageActuelleUsers - 1) * itemsParPageUsers;
    const fin = debut + itemsParPageUsers;
    const utilisateursPage = utilisateursFiltres.slice(debut, fin);
    
    container.innerHTML = '';
    
    if (utilisateursPage.length === 0) {
        container.innerHTML = '<p style="text-align:center; padding:2rem; color:#666;">Aucun utilisateur trouvé</p>';
        return;
    }
    
    utilisateursPage.forEach(u => {
        const photoUrl = u.photo_profil ? `uploads/${u.photo_profil}` : 'https://via.placeholder.com/60';
        const badgeAdmin = u.is_admin ? '<span class="produit-badge" style="background:#10b981;">Admin</span>' : '';
        const badgeBloque = u.is_blocked ? '<span class="produit-badge" style="background:#ef4444;">Bloqué du site</span>' : '';
        const badgeForum = u.forum_blocked ? '<span class="produit-badge" style="background:#f59e0b;">Bloqué du forum</span>' : '';
        
        container.innerHTML += `
            <div class="question-item" style="display:flex; gap:1rem; align-items:center;">
                <img src="${photoUrl}" alt="${u.prenom}" style="width:60px; height:60px; object-fit:cover; border-radius:50%;" onerror="this.src='https://via.placeholder.com/60'">
                <div style="flex:1;">
                    <strong>${u.prenom} ${u.nom}</strong> ${badgeAdmin} ${badgeBloque} ${badgeForum}
                    <p style="font-size:0.9rem; color:#666;"><i class="fas fa-envelope"></i> ${u.email}</p>
                    <p style="font-size:0.9rem; color:#666;"><i class="fas fa-phone"></i> ${u.telephone || 'N/A'}</p>
                    <p style="font-size:0.85rem; color:#999;">Inscrit le: ${new Date(u.created_at).toLocaleDateString()} | Commandes: ${u.nb_commandes || 0}</p>
                </div>
                <div style="display:flex; gap:0.5rem; flex-direction:column;">
                    <button onclick="toggleBlocageSite('${u.id}', ${!u.is_blocked})" style="padding:0.5rem 1rem; background:${u.is_blocked ? '#10b981' : '#ef4444'}; color:white; border:none; border-radius:5px; cursor:pointer; white-space:nowrap;">
                        <i class="fas ${u.is_blocked ? 'fa-unlock' : 'fa-ban'}"></i> ${u.is_blocked ? 'Débloquer site' : 'Bloquer site'}
                    </button>
                    <button onclick="toggleBlocageForum('${u.id}', ${!u.forum_blocked})" style="padding:0.5rem 1rem; background:${u.forum_blocked ? '#10b981' : '#f59e0b'}; color:white; border:none; border-radius:5px; cursor:pointer; white-space:nowrap;">
                        <i class="fas ${u.forum_blocked ? 'fa-unlock' : 'fa-comment-slash'}"></i> ${u.forum_blocked ? 'Débloquer forum' : 'Bloquer forum'}
                    </button>
                    ${!u.is_admin ? `<button onclick="supprimerUtilisateur('${u.id}')" style="padding:0.5rem 1rem; background:#dc2626; color:white; border:none; border-radius:5px; cursor:pointer; white-space:nowrap;">
                        <i class="fas fa-trash"></i> Supprimer
                    </button>` : ''}
                </div>
            </div>
        `;
    });
    
    afficherPaginationUsers();
}

function afficherPaginationUsers() {
    const container = document.getElementById('paginationUtilisateurs');
    if (!container) return;
    
    const totalPages = Math.ceil(utilisateursFiltres.length / itemsParPageUsers);
    
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }
    
    container.innerHTML = '';
    
    for (let i = 1; i <= totalPages; i++) {
        container.innerHTML += `
            <button onclick="changerPageUsers(${i})" style="padding:0.5rem 1rem; border:2px solid var(--primary-color); background:${i === pageActuelleUsers ? 'var(--primary-color)' : 'white'}; color:${i === pageActuelleUsers ? 'white' : 'var(--primary-color)'}; border-radius:5px; cursor:pointer;">
                ${i}
            </button>
        `;
    }
}

function changerPageUsers(page) {
    pageActuelleUsers = page;
    afficherUtilisateurs();
}

async function toggleBlocageSite(userId, bloquer) {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ is_blocked: bloquer })
        });
        
        if (response.ok) {
            afficherNotification(bloquer ? 'Utilisateur bloqué du site' : 'Utilisateur débloqué du site', 'success');
            chargerUtilisateurs();
        }
    } catch (error) {
        console.error('Erreur blocage utilisateur:', error);
        afficherNotification('Erreur lors du blocage', 'error');
    }
}

async function toggleBlocageForum(userId, bloquer) {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ forum_blocked: bloquer })
        });
        
        if (response.ok) {
            afficherNotification(bloquer ? 'Utilisateur bloqué du forum' : 'Utilisateur débloqué du forum', 'success');
            chargerUtilisateurs();
        }
    } catch (error) {
        console.error('Erreur blocage forum:', error);
        afficherNotification('Erreur lors du blocage', 'error');
    }
}

async function supprimerUtilisateur(userId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible.')) return;
    
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}`, {
            method: 'DELETE',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        if (response.ok) {
            afficherNotification('Utilisateur supprimé', 'success');
            chargerUtilisateurs();
        }
    } catch (error) {
        console.error('Erreur suppression utilisateur:', error);
        afficherNotification('Erreur lors de la suppression', 'error');
    }
}

// Écouter les changements de recherche et pagination
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('searchUtilisateur')?.addEventListener('input', filtrerUtilisateurs);
    document.getElementById('paginationUsers')?.addEventListener('change', () => {
        pageActuelleUsers = 1;
        afficherUtilisateurs();
    });
});
// ============= STATISTIQUES EN TEMPS RÉEL =============

let intervalStats = null;

// Charger les statistiques réelles depuis la base
async function chargerStatistiquesReelles() {
    try {
        // Total clients
        const responseClients = await fetch(`${SUPABASE_URL}/rest/v1/users?select=id&is_admin=eq.false`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Prefer': 'count=exact'
            }
        });
        const totalClients = parseInt(responseClients.headers.get('Content-Range')?.split('/')[1] || 0);
        
        // Revenu total (commandes: en_attente, traitee, livree)
        const responseRevenu = await fetch(`${SUPABASE_URL}/rest/v1/commandes?select=total&statut=in.(en_attente,traitee,livree)`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        const commandes = await responseRevenu.json();
        const revenuTotal = commandes.reduce((sum, c) => sum + parseFloat(c.total), 0);
        
        // Commandes du jour
        const aujourdhui = new Date().toISOString().split('T')[0];
        const responseJour = await fetch(`${SUPABASE_URL}/rest/v1/commandes?select=id&created_at=gte.${aujourdhui}T00:00:00&statut=in.(en_attente,traitee,livree)`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Prefer': 'count=exact'
            }
        });
        const commandesJour = parseInt(responseJour.headers.get('Content-Range')?.split('/')[1] || 0);
        
        // Mettre à jour l'affichage
        document.getElementById('statTotalClients').textContent = totalClients;
        document.getElementById('statRevenuTotal').textContent = `${Math.round(revenuTotal)} FCFA`;
        document.getElementById('statCommandesJour').textContent = commandesJour;
        
        // Charger les graphiques
        await chargerGraphiqueVentes();
        await chargerGraphiqueCategories();
        
    } catch (error) {
        console.error('Erreur chargement statistiques:', error);
    }
}

// Graphique des ventes par mois
async function chargerGraphiqueVentes() {
    try {
        // Récupérer les commandes des 6 derniers mois
        const il6Mois = new Date();
        il6Mois.setMonth(il6Mois.getMonth() - 6);
        
        const response = await fetch(`${SUPABASE_URL}/rest/v1/commandes?select=total,created_at&created_at=gte.${il6Mois.toISOString()}&statut=in.(en_attente,traitee,livree)`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        const commandes = await response.json();
        
        // Regrouper par mois
        const ventesMois = {};
        const moisNoms = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
        
        commandes.forEach(c => {
            const date = new Date(c.created_at);
            const mois = moisNoms[date.getMonth()];
            ventesMois[mois] = (ventesMois[mois] || 0) + parseFloat(c.total);
        });
        
        // Préparer les données pour le graphique
        const labels = Object.keys(ventesMois);
        const data = Object.values(ventesMois);
        
        // Détruire l'ancien graphique
        if (chartVentes) {
            chartVentes.destroy();
        }
        
        // Créer le nouveau graphique
        const ctx = document.getElementById('graphiqueVentes')?.getContext('2d');
        if (ctx) {
            chartVentes = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels.length > 0 ? labels : ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun'],
                    datasets: [{
                        label: 'Ventes (FCFA)',
                        data: data.length > 0 ? data : [0, 0, 0, 0, 0, 0],
                        borderColor: 'rgb(255, 106, 0)',
                        backgroundColor: 'rgba(255, 106, 0, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        title: {
                            display: true,
                            text: 'Évolution des ventes (6 derniers mois)'
                        }
                    }
                }
            });
        }
    } catch (error) {
        console.error('Erreur graphique ventes:', error);
    }
}

// Graphique des ventes par catégorie
async function chargerGraphiqueCategories() {
    try {
        // Récupérer tous les détails de commandes
        const response = await fetch(`${SUPABASE_URL}/rest/v1/commande_details?select=produit_id,quantite`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        const details = await response.json();
        
        // Compter les ventes par produit
        const ventesParProduit = {};
        details.forEach(d => {
            ventesParProduit[d.produit_id] = (ventesParProduit[d.produit_id] || 0) + d.quantite;
        });
        
        // Récupérer les produits avec leurs catégories
        const responseProduits = await fetch(`${SUPABASE_URL}/rest/v1/produits?select=id,categorie_id,categories(nom)`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        const produits = await responseProduits.json();
        
        // Grouper par catégorie
        const ventesParCategorie = {};
        produits.forEach(p => {
            const catNom = p.categories?.nom || 'Sans catégorie';
            const ventes = ventesParProduit[p.id] || 0;
            ventesParCategorie[catNom] = (ventesParCategorie[catNom] || 0) + ventes;
        });
        
        // Préparer les données
        const labels = Object.keys(ventesParCategorie);
        const data = Object.values(ventesParCategorie);
        
        // Détruire l'ancien graphique
        if (chartCategories) {
            chartCategories.destroy();
        }
        
        // Créer le nouveau graphique
        const ctx = document.getElementById('graphiqueCategories')?.getContext('2d');
        if (ctx) {
            chartCategories = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels.length > 0 ? labels : ['Aucune donnée'],
                    datasets: [{
                        label: 'Ventes par catégorie',
                        data: data.length > 0 ? data : [0],
                        backgroundColor: [
                            'rgba(255, 106, 0, 0.7)',
                            'rgba(255, 133, 51, 0.7)',
                            'rgba(229, 50, 56, 0.7)',
                            'rgba(255, 105, 180, 0.7)',
                            'rgba(26, 26, 26, 0.7)',
                            'rgba(255, 153, 0, 0.7)'
                        ]
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        title: {
                            display: true,
                            text: 'Ventes par catégorie (produits commandés)'
                        }
                    }
                }
            });
        }
    } catch (error) {
        console.error('Erreur graphique catégories:', error);
    }
}

// Démarrer l'actualisation automatique des stats
function demarrerActualisationStats() {
    // Charger immédiatement
    chargerStatistiquesReelles();
    
    // Puis actualiser toutes les 60 secondes
    if (intervalStats) {
        clearInterval(intervalStats);
    }
    intervalStats = setInterval(chargerStatistiquesReelles, 60000);
}

// Arrêter l'actualisation
function arreterActualisationStats() {
    if (intervalStats) {
        clearInterval(intervalStats);
        intervalStats = null;
    }
}
