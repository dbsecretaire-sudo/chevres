/** Catégories de données enregistrées localement (une entrée par type d'enregistrement). */
export const CATEGORIE_STOCKAGE = {
  CHEPTEL: 'cheptel',
  VENTES: 'ventes',
  FACTURES: 'factures',
  VISITES_VETERINAIRE: 'visites_veterinaire',
  /** Les traitements donnés aux animaux, avec leurs délais d'attente (lait, viande). */
  TRAITEMENTS: 'traitements',
  CONTROLES: 'controles',
} as const;

/** Préfixe de toutes les clés AsyncStorage de l'application (le « v1 » est la version du format des données). */
export const PREFIXE_STOCKAGE = 'troupeau:v1:';

/** Séparateur des segments d'une clé de stockage. */
export const SEPARATEUR_CLE = ':';

/** Segment ajouté au préfixe pour les établissements autres que l'établissement historique. */
export const SEGMENT_ETABLISSEMENT = 'e';

/** L'établissement par défaut est l'exploitation du serveur « exploitation » : il garde le préfixe d'origine, les données restent sans migration. */
export const ID_ETABLISSEMENT_DEFAUT = 'exploitation';

/** Noms (suffixes) des clés de stockage. */
export const CLE_STOCKAGE = {
  ETABLISSEMENTS: 'etablissements',
  ETABLISSEMENT_ACTIF: 'etablissement-actif',
  /** Les espèces ajoutées par l'utilisateur et les réglages modifiés des espèces d'office (communs à tous les établissements). */
  ESPECES: 'especes',
  ESPECE_COURANTE: 'espece-courante',
  FOURNISSEURS: 'fournisseurs',
  CLIENTS: 'clients',
  /** Les documents d'identification et d'installation de l'exploitation (pièces scannées). */
  IDENTIFICATION: 'identification',
  /** Les déclarations à la Chambre d'agriculture (une par année et espèce, avec leur fichier). Zone synchronisée, pour que le web et les autres appareils les voient. */
  DECLARATIONS_CHAMBRE: 'declarations-chambre',
  /** Les primes prévisionnelles (le paramétrage des aides : taux, plafonds, coefficients, effectifs déclarés). Zone synchronisée, pour être les mêmes sur tous les appareils. */
  PRIMES_PREVISIONNELLES: 'primes-previsionnelles',
  /** L'identité de l'exploitation (Mon établissement : exploitant, adresse, SIRET, PACAGE, détenteur, cheptels). Zone synchronisée, pour être la même sur tous les appareils et sur le serveur. */
  IDENTITE_EXPLOITATION: 'identite-exploitation',
  /** Les listes de choix personnalisées (assurance de, catégories de dépense, circuits de vente, types de document). Zone synchronisée, pour être les mêmes sur tous les appareils et sur le serveur. */
  LISTES_PERSO: 'listes-perso',
  /** La flotte (les véhicules de l'exploitation, avec leur carte grise, leur assurance et leurs réparations). Zone synchronisée, pour être la même sur tous les appareils et sur le serveur. */
  FLOTTE: 'flotte',
  /** Les rappels validés (déclarations RSA, URSSAF, envois à la chambre d'agriculture). Zone synchronisée, pour qu'une validation faite sur un appareil vaille sur tous les autres et sur le serveur. */
  RAPPELS_VALIDES: 'rappels-valides',
  /** Les conventions avec les propriétaires (le contrat et ses parcelles). Zone synchronisée : une fiche par convention. */
  CONVENTIONS_FONCIERES: 'conventions-foncieres',
  /** Les parcelles qui appartiennent à l'exploitant (cadastre et superficie). Zone synchronisée : une fiche par parcelle. */
  PARCELLES_EXPLOITANT: 'parcelles-exploitant',
  /** Les tiers que l'utilisateur ajoute aux partenaires ou en retire (Organisation, dans Partenaires). */
  PARTENAIRES: 'partenaires',
  /** La date de la dernière sauvegarde (fichier ou Google Drive) : l'accueil rappelle d'en faire une quand elle date de trop. */
  DERNIERE_SAUVEGARDE: 'derniere-sauvegarde',
  DOSSIERS: 'dossiers',
  GITE: 'gite',
  TRADING: 'trading',
  BAR: 'bar',
  /** Les activités annexes du gîte (pizza, charcuterie, guide…) : leurs catégories, leurs articles et leurs tickets. */
  ANNEXES: 'annexes',
  /** L'onglet Commercial : les commandes des clients et les tarifs par catégorie de client. */
  COMMERCIAL: 'commercial',
  /** Les documents (PDF) générés par l'application, gardés pour garder un historique. */
  BIBLIOTHEQUE: 'bibliotheque',
  STOCK: 'stock',
  COMPTES_PCG: 'comptes-pcg',
  SETTINGS: 'settings',
  DONNEES: 'data',
  ANNEES: 'years',
  INDEX: 'index',
} as const;
