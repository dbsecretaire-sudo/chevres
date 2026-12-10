-- Compression de l'historique des fiches (sans perte de données).
-- Chaque ancienne version est gardée compressée (COMPRESS, zlib), dans une nouvelle colonne contenu_compresse.
-- Une version supprimée (contenu NULL) reste NULL : la distinction est gardée.
--
-- Ordre à suivre, dans phpMyAdmin (base prontabchevres), en une seule séance :
--   A. Faire d'abord une sauvegarde de la base (Exporter, format SQL).
--   B. Exécuter les étapes 1 à 3 (ci-dessous). Ne rien remplacer encore : l'ancienne colonne reste en place.
--   C. Vérifier : l'étape 3 doit afficher 0 écart.
--   D. Envoyer le nouveau synchro.php sur le serveur (il écrit dans contenu_compresse).
--   E. Exécuter les étapes 4 à 6.
--
-- Pendant B à D, l'ancien synchro.php continue d'écrire dans contenu : l'étape 4 rattrape ces lignes avant de les compresser.

-- Étape 1 : la colonne compressée, à côté de l'ancienne.
ALTER TABLE historique_fiches ADD COLUMN contenu_compresse LONGBLOB NULL;

-- Étape 2 : compresser l'existant. Peut prendre quelques secondes.
UPDATE historique_fiches SET contenu_compresse = COMPRESS(contenu) WHERE contenu_compresse IS NULL AND contenu IS NOT NULL;

-- Étape 3 : vérification. ecarts doit valoir 0 et non_compresses doit valoir 0 avant de continuer.
-- La taille avant et après permet de voir le gain sur vos données.
SELECT
  COUNT(*) AS lignes,
  SUM(contenu IS NOT NULL AND contenu_compresse IS NULL) AS non_compresses,
  SUM(contenu_compresse IS NOT NULL AND CONVERT(UNCOMPRESS(contenu_compresse) USING utf8mb4) <> contenu) AS ecarts,
  ROUND(SUM(LENGTH(contenu)) / 1048576, 1) AS mo_avant,
  ROUND(SUM(LENGTH(contenu_compresse)) / 1048576, 1) AS mo_apres
FROM historique_fiches;

-- Étape 4 (après l'envoi du nouveau synchro.php) : rattraper les lignes écrites par l'ancien synchro.php entre-temps.
UPDATE historique_fiches SET contenu_compresse = COMPRESS(contenu) WHERE contenu_compresse IS NULL AND contenu IS NOT NULL;
-- Puis relancer la requête de l'étape 3 : non_compresses doit valoir 0 et ecarts 0. Sinon, ne pas aller plus loin.

-- Étape 5 : vider l'ancienne colonne. Les lignes compressées n'ont plus de copie en clair : c'est voulu, et c'est la seule étape
-- qui retire des données de la colonne contenu. À ne lancer qu'après une vérification réussie à l'étape 4.
UPDATE historique_fiches SET contenu = NULL WHERE contenu_compresse IS NOT NULL;

-- Étape 6 : rendre la place sur le disque (la table est réécrite ; quelques secondes).
OPTIMIZE TABLE historique_fiches;
