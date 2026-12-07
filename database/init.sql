-- =============================================================================
-- Étape 5 : Initialisation de la base de données MySQL 8.0
-- Projet : NOVA STOCK — Application Web de Gestion des Produits
-- =============================================================================

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

CREATE DATABASE IF NOT EXISTS products_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE products_db;

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
    min_stock INT NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
    supplier VARCHAR(100) NOT NULL DEFAULT 'Studio Nova Supply',
    accent_color VARCHAR(20) NOT NULL DEFAULT '#6366f1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category),
    INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Jeu de données initial (produits variés pour démontrer tous les états de stock)
INSERT INTO products (sku, name, category, description, price, stock, min_stock, supplier, accent_color) VALUES
    ('NV-AUD-001', 'Casque Studio Aether Pro', 'Audio', 'Casque circum-auriculaire sans fil à réduction de bruit active adaptative et transducteurs 45 mm haute fidélité.', 289.90, 24, 6, 'Aether Acoustics', '#6366f1'),
    ('NV-INF-002', 'Clavier Mécanique Kroma 75%', 'Informatique', 'Châssis aluminium CNC anodisé, switches tactiles lubrifiés à chaud et rétroéclairage ambre subtil.', 169.00, 14, 5, 'Kroma Labs', '#0ea5e9'),
    ('NV-ECL-003', 'Lampe Architecte Lumina Arc', 'Éclairage', 'Barre LED asymétrique anti-reflet avec variateur tactile de température de couleur (2700K-6500K).', 119.50, 4, 6, 'Atelier Lumina', '#f59e0b'),
    ('NV-INF-004', 'Écran 4K UltraSharp 27" Vision', 'Informatique', 'Dalle IPS Black calibrée en usine (99% DCI-P3), hub USB-C 90W intégré et pied ergonomique.', 549.00, 9, 4, 'OptiView Tech', '#10b981'),
    ('NV-MOB-005', 'Support Bureau Noyer Massif', 'Mobilier', 'Réhausseur double écran façonné en noyer européen huilé avec plateau de rangement dissimulé.', 145.00, 3, 5, 'Bois & Forme', '#ec4899'),
    ('NV-ACC-006', 'Hub Thunderbolt 4 Dock Pro', 'Accessoires', 'Station d''accueil 12-en-1 aluminium brossé avec double sortie 4K 60Hz, Ethernet 2.5G et lecteur SD UHS-II.', 219.00, 0, 4, 'Nexus Connect', '#8b5cf6'),
    ('NV-AUD-007', 'Microphone USB-C Pulse Voice', 'Audio', 'Capsule cardioïde dynamique avec préampli intégré, monitoring zéro latence et filtre anti-pop magnétique.', 139.90, 18, 5, 'Aether Acoustics', '#14b8a6'),
    ('NV-ACC-008', 'Tapis de Bureau Feutre Mérinos', 'Accessoires', 'Sous-main grand format (90 x 40 cm) en laine mérinos anthracite avec base antidérapante en liège naturel.', 54.00, 32, 8, 'Atelier Nord', '#f97316')
ON DUPLICATE KEY UPDATE name = VALUES(name);
