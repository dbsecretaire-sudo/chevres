-- Recréation de la base de l'application (prontabchevres), en une seule fois.
-- À utiliser si le serveur tombe ou si la base est compromise : sur une base VIDE (ou neuve) de l'hébergement, dans phpMyAdmin
-- (espace OVH > Bases de données > prontabchevres > onglet SQL). Toutes les tables sont créées dans l'ordre des clés étrangères.
--
-- Ce fichier reprend les anciens scripts schema*.sql, avec leurs ajouts successifs (rôles, accès multiples, exploitations,
-- espèces, pièces jointes, sécurité des connexions, validation groupée et historique des décisions).
--
-- Après ce script :
--   1. Recréer le compte administrateur avec creer-utilisateur.php (le mot de passe n'est jamais dans ce fichier).
--   2. Remettre config.php (mot de passe de la base) et les fichiers PHP de api/ à jour.
--   3. Les données (fiches, sauvegardes, pièces) ne reviennent pas par ce script : elles reviennent par la synchronisation
--      (Recevoir) depuis un appareil qui a encore les données, ou par une sauvegarde.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- Les comptes et leur connexion
-- ---------------------------------------------------------------------------

-- Les personnes qui ont un accès. Le rôle : administrateur, modérateur ou utilisateur.
CREATE TABLE IF NOT EXISTS utilisateurs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  identifiant VARCHAR(64) NOT NULL UNIQUE,
  mot_de_passe_hash VARCHAR(255) NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'moderateur',
  nom VARCHAR(64) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Les connexions ouvertes : un jeton par appareil. Le serveur ne garde que l'empreinte (SHA-256) du jeton.
CREATE TABLE IF NOT EXISTS sessions (
  jeton CHAR(64) PRIMARY KEY,
  utilisateur_id INT NOT NULL,
  expire_le DATETIME NOT NULL,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Les échecs de connexion, pour refuser les essais en série (5 échecs en 15 minutes pour un identifiant).
CREATE TABLE IF NOT EXISTS connexions_echouees (
  identifiant VARCHAR(64) NOT NULL,
  quand DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_identifiant_quand (identifiant, quand)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Les exploitations et les accès
-- ---------------------------------------------------------------------------

-- La liste des exploitations. Une exploitation ne peut pas être supprimée tant qu'elle a des données (ON DELETE RESTRICT).
CREATE TABLE IF NOT EXISTS exploitations (
  etablissement VARCHAR(64) NOT NULL PRIMARY KEY,
  nom VARCHAR(128) NULL,
  animaux VARCHAR(255) NULL,
  cree_le DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Les exploitations ouvertes à un compte (un administrateur voit toutes les exploitations, sans ligne ici).
CREATE TABLE IF NOT EXISTS acces_exploitations (
  utilisateur_id INT NOT NULL,
  etablissement VARCHAR(64) NOT NULL,
  PRIMARY KEY (utilisateur_id, etablissement),
  CONSTRAINT fk_acces_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE,
  CONSTRAINT fk_acces_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Les données synchronisées
-- ---------------------------------------------------------------------------

-- La sauvegarde complète de chaque exploitation, avec son numéro de version (pour repérer les conflits).
CREATE TABLE IF NOT EXISTS sauvegardes (
  etablissement VARCHAR(64) NOT NULL PRIMARY KEY,
  donnees LONGTEXT NOT NULL,
  version INT NOT NULL,
  modifie_le DATETIME NOT NULL,
  modifie_par VARCHAR(64) NOT NULL,
  CONSTRAINT fk_sauvegardes_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Chaque fiche (une entrée d'une liste, un réglage…) : sa zone, son identifiant et son contenu.
-- contenu vide (NULL) = fiche supprimée. La dernière modification gagne sur la fiche touchée.
CREATE TABLE IF NOT EXISTS fiches (
  etablissement VARCHAR(64) NOT NULL,
  zone VARCHAR(128) NOT NULL,
  identifiant VARCHAR(191) NOT NULL,
  contenu LONGTEXT NULL,
  version INT NOT NULL,
  modifie_le DATETIME(3) NOT NULL,
  modifie_par VARCHAR(64) NOT NULL,
  PRIMARY KEY (etablissement, zone, identifiant),
  CONSTRAINT fk_fiches_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Chaque ancienne version d'une fiche, gardée quand elle est remplacée : rien n'est perdu sans retour possible.
-- Le contenu est compressé (COMPRESS, zlib) : pour le relire, UNCOMPRESS(contenu_compresse). NULL = fiche supprimée à cette version.
CREATE TABLE IF NOT EXISTS historique_fiches (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  etablissement VARCHAR(64) NOT NULL,
  zone VARCHAR(128) NOT NULL,
  identifiant VARCHAR(191) NOT NULL,
  contenu_compresse LONGBLOB NULL,
  version INT NOT NULL,
  remplacee_le DATETIME(3) NOT NULL,
  remplacee_par VARCHAR(64) NOT NULL,
  INDEX idx_historique_fiche (etablissement, zone, identifiant),
  CONSTRAINT fk_historique_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Le journal des changements, dans l'ordre : chaque appareil demande « tout ce qui a changé après le numéro N ».
CREATE TABLE IF NOT EXISTS journal (
  rang BIGINT AUTO_INCREMENT PRIMARY KEY,
  etablissement VARCHAR(64) NOT NULL,
  zone VARCHAR(128) NOT NULL,
  identifiant VARCHAR(191) NOT NULL,
  INDEX idx_journal_etablissement (etablissement, rang),
  CONSTRAINT fk_journal_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Les fichiers joints synchronisés (PDF et images, 5 Mo au plus chacun).
CREATE TABLE IF NOT EXISTS pieces_jointes (
  etablissement VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  extension VARCHAR(16) NOT NULL,
  mime VARCHAR(128) NOT NULL,
  taille INT UNSIGNED NOT NULL,
  contenu LONGBLOB NOT NULL,
  envoye_par VARCHAR(64) NOT NULL,
  envoye_le DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (etablissement, id),
  CONSTRAINT fk_pieces_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- La validation des saisies (utilisateurs et saisies en mode normal)
-- ---------------------------------------------------------------------------

-- Les saisies en attente de la validation d'un modérateur. Rien n'entre dans les données tant qu'elles ne sont pas validées.
-- groupe : les saisies d'une même action ne font qu'une carte à valider.
CREATE TABLE IF NOT EXISTS attentes_validation (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  etablissement VARCHAR(64) NOT NULL,
  zone VARCHAR(128) NOT NULL,
  identifiant VARCHAR(191) NOT NULL,
  contenu LONGTEXT NULL,
  auteur VARCHAR(64) NOT NULL,
  cree_le DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  groupe VARCHAR(80) NULL,
  INDEX idx_attentes_etablissement (etablissement, id),
  CONSTRAINT fk_attentes_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- L'historique des décisions (validées ou refusées), avec la fiche telle qu'elle était (contenu) et telle qu'elle est après (actuel).
CREATE TABLE IF NOT EXISTS attentes_decidees (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  etablissement VARCHAR(64) NOT NULL,
  zone VARCHAR(128) NOT NULL,
  identifiant VARCHAR(191) NOT NULL,
  contenu LONGTEXT NULL,
  actuel LONGTEXT NULL,
  auteur VARCHAR(64) NOT NULL,
  decision VARCHAR(16) NOT NULL,
  decide_par VARCHAR(64) NOT NULL,
  decide_le DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  cree_le DATETIME(3) NULL,
  INDEX idx_decidees_etablissement (etablissement, id),
  CONSTRAINT fk_decidees_exploitation FOREIGN KEY (etablissement) REFERENCES exploitations (etablissement) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- Vérification : les tables attendues doivent être listées (douze au total).
SHOW TABLES;
