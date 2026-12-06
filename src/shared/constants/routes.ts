
/** Adresses (routes) de navigation de l'application — à modifier ici uniquement. */

/** Les familles de contrôles qui relèvent de la Production (le reste est dans le Cheptel). */
const FAMILLES_DE_PRODUCTION = ['laitier', 'analyse', 'officiel', 'autocontrole', 'salmonelle'];

/** Le dossier des écrans des partenaires (les groupements, organismes, assureurs, équarrisseurs) : dans l'onglet Commercial. */
const DOSSIER_PARTENAIRES = '/commercial/partenaires';

/** Le dossier des écrans de contrôle d'une famille : Commercial pour les partenaires, Production pour le lait, Cheptel (santé) pour le reste. */
const baseControles = (famille: string): string =>
  famille === 'groupement'
    ? DOSSIER_PARTENAIRES
    : FAMILLES_DE_PRODUCTION.includes(famille)
      ? '/ferme/atelier/controles'
      : '/sante/controles';

export const ROUTES = {
  INFORMATIONS_EXPLOITATION: '/plus/informations-exploitation',
  /** L'accueil de la ferme (l'exploitation et le travail du produit), d'où qu'on vienne : le paramètre change à chaque appel, pour que l'accueil quitte l'intérieur où il était. */
  accueilFerme: () => `/?accueil=${Date.now()}` as const,
  /** L'accueil tel qu'on l'a quitté (dans l'intérieur donné, ou sur la carte) : là où la flèche de retour ramène après un bouton. */
  retourAccueil: (interieur?: string) => `/?accueil=retour&interieur=${interieur ?? ''}` as const,
  /** Les tuiles de l'accueil ouvrent sous /accueil (comme le Dossier PAC). */
  /** La page Rappels : ce qui est à valider (en retard, à venir). */
  RAPPELS: '/accueil/rappels',
  /** L'historique des rappels validés (ouvert par l'horloge de la page Rappels). */
  RAPPELS_HISTORIQUE: '/accueil/rappels-historique',
  /** Les tuiles « lieux de la ferme » de l'accueil : chacune ouvre sous /accueil. */
  ACCUEIL_FERME: '/accueil/ferme',
  ACCUEIL_LIEU_ALIMENTS: '/accueil/lieu/aliments',
  ACCUEIL_FLOTTE: '/accueil/flotte',
  ACCUEIL_COMPTABILITE: '/accueil/comptabilite',
  /** Le didacticiel : toutes les options de l'application, expliquées (activable sur l'accueil). */
  DIDACTICIEL: '/plus/didacticiel',
  REGLAGES: '/plus/reglages',

  /** L'onglet Cheptel : le cheptel (la liste des animaux) et ce qui s'y rapporte. */
  /** La base « ferme » : sa page de menu, et ses sous-routes (atelier, commerce, gestion, documents). */
  FERME: '/ferme',
  FERME_ATELIER_STOCKS: '/ferme/atelier/stocks',
  /** Le Commerce : c'est le groupe « Commerce » des Documents, ouvert à l'arrivée. */
  FERME_COMMERCE: '/ferme/documents?ouvert=Commerce',
  FERME_DOCUMENTS: '/ferme/documents',
  /** Le compte de la ferme : son identifiant, son rôle, ses exploitations (ouvert depuis le menu de l'avatar). */
  COMPTE: '/compte',
  /** Le Dossier PAC ouvert depuis les Documents de la Ferme : sa propre adresse, pour revenir aux Documents. */
  FERME_DOCUMENTS_DOSSIER_PAC: '/ferme/documents/dossier-pac',
  /** La Ferme (son accueil, « Ferme » de la barre du bas) : son adresse est /ferme. */
  CHEPTEL: '/ferme',
  /** La liste des animaux vivants. */
  /** La liste des animaux : la page « Tous les animaux » (l'ancienne liste « Cheptel actif » n'existe plus). */
  CHEPTEL_LISTE: '/ferme/atelier/lieu/animaux',
  /** La page de menu du cheptel : les pages où l'on entre (animaux, naissances, sorties, lots, traitements, boucles, contrôles). */
  CHEPTEL_MENU: '/ferme',
  CHEPTEL_BILAN: '/ferme/gestion/bilan',
  /** Le tableau de bord du cheptel : la pyramide des âges et les mouvements de l'année. */
  CHEPTEL_TABLEAU_DE_BORD: '/cheptel/tableau-de-bord',
  /** Les naissances (les mises bas, portée par portée) et les sorties (mortes, vendues, abattoir). */
  CHEPTEL_NAISSANCES: '/ferme/naissances',
  CHEPTEL_HISTORIQUE: '/ferme/historique',
  /** Le répertoire des naissances (mode simple) : les chèvres qui ont mis bas ces six derniers mois, par numéro de boucle. */
  FERME_REPERTOIRE_NAISSANCES: '/ferme/repertoire-naissances',
  /** Le dossier PAC : suivi des mouvements, bordereaux de perte, recensement, déclaration d'estive. */
  CHEPTEL_DOSSIER_PAC: '/accueil/dossier-pac',
  /** La bibliothèque des documents générés ; `bibliothequeDepuis` l'ouvre depuis un écran (la flèche de retour y revient). */
  CHEPTEL_BIBLIOTHEQUE: '/cheptel/bibliotheque',
  /** Les documents de circulation à déposer (ventes et dépenses d'animaux vivants) ; `documentsCirculationDepuis` l'ouvre, avec éventuellement l'écriture à mettre en évidence. */
  CHEPTEL_DOCUMENTS_CIRCULATION: '/cheptel/documents-circulation',
  /** La fenêtre du répertoire des boucles : une ligne par année depuis l'installation, et une pour avant l'installation. */
  CHEPTEL_REPERTOIRE_BOUCLES: '/cheptel/repertoire-boucles',
  documentsCirculationDepuis: (retour: string, ecriture?: string) =>
    `/cheptel/documents-circulation?retour=${encodeURIComponent(retour)}${ecriture ? `&ecriture=${encodeURIComponent(ecriture)}` : ''}` as const,
  bibliothequeDepuis: (retour: string) => `/cheptel/bibliotheque?retour=${encodeURIComponent(retour)}` as const,
  /** Les traitements donnés aux animaux et leurs délais d'attente. */
  CHEPTEL_TRAITEMENTS: '/cheptel/traitements',
  CHEPTEL_TRAITEMENT_NOUVEAU: '/cheptel/traitement',
  /** Un nouveau traitement pour un lot d'animaux (ses boucles sont déjà reprises). */
  traitementPourLot: (lotId: string) => `/cheptel/traitement?lotId=${lotId}` as const,
  /** Un nouveau traitement pour une visite vétérinaire (`visite` : la facture du vétérinaire) : il s'y rattache. */
  traitementPourVisite: (visite: string) => `/cheptel/traitement?visite=${visite}` as const,
  /** Les lots d'animaux et le suivi sanitaire de chacun. */
  CHEPTEL_LOTS: '/ferme/gestion/lots',
  CHEPTEL_LOT_NOUVEAU: '/cheptel/lot',
  /** La gestion des catégories de lots : renommer, ajouter, supprimer, ranger. */
  CHEPTEL_LOTS_CATEGORIES: '/cheptel/lots-categories',
  /** Les lots d'une catégorie (`autres` : ceux sans catégorie), dans leur propre page. */
  lotsDeLaCategorie: (categorie: string) => `/cheptel/lots-categorie?categorie=${encodeURIComponent(categorie)}` as const,
  /** Un nouveau lot, dans la catégorie donnée. */
  lotNouveau: (categorie: string) => `/cheptel/lot?categorie=${encodeURIComponent(categorie)}` as const,
  lot: (id: string) => `/cheptel/lot?id=${id}` as const,
  /** L'assistant « Nouveau lot d'abattoir » : le départ d'animaux (le choix des animaux, le document de circulation, vivants ou morts), avant toute écriture. */
  lotAbattoirNouveau: (destination?: 'vivants') =>
    `/ferme/atelier/lot-abattoir${destination ? `?destination=${destination}` : ''}` as const,
  /** Les documents du groupement sanitaire (GDS) déposés par l'éleveur. */
  DOCUMENTS_GDS: '/ferme/atelier/documents-gds',
  /** La flotte : la liste des véhicules de l'exploitation (depuis le Garage). */
  FLOTTE: '/ferme/atelier/flotte',
  /** Un véhicule de la flotte (sans identifiant : un nouveau), ouvert sur un onglet (informations, assurance, reparations). */
  vehicule: (id?: string, onglet?: string) =>
    `/ferme/atelier/vehicule${id || onglet ? '?' : ''}${[id ? `id=${id}` : '', onglet ? `onglet=${onglet}` : ''].filter(Boolean).join('&')}` as const,
  /** Les rapports d'essais du laboratoire (prophylaxie) déposés par l'éleveur. */
  RAPPORTS_ESSAIS_GDS: '/ferme/atelier/rapports-essais',
  /** La fiche d'une vente d'animaux vivants : l'acheteur, les animaux, le document de circulation, la facture. */
  venteVivants: (id: string) => `/ferme/atelier/depart?id=${id}` as const,
  /** « Ajouter du lait » : le lait du jour, sans date (celle d'aujourd'hui), seulement les litres. */
  LAIT_DU_JOUR: '/ferme/atelier/lait-du-jour',
  /** L'écran « terrain » d'une zone de l'accueil (le troupeau, l'atelier, l'accueil du public) : de très grands boutons, une action chacun. */
  terrain: (zone: string) => `/ferme/atelier/terrain?zone=${zone}` as const,
  /** Une page de rubrique du mode avancé (les listes du menu « Plus », le mouvement des chèvres) : `nom` désigne la rubrique (voir rubriquesDuPlus). */
  rubrique: (nom: string) => `/rubrique/${nom}` as const,
  /** Les ventes d'animaux vivants : la liste d'abord, puis « Nouvelle vente ». */
  VENTES_VIVANTS: '/ferme/atelier/ventes-vivants',
  /** Le cadre réglementaire de l'atelier (fabriquer et vendre fromages, viande, charcuterie ; la Corse). */
  CADRE_REGLEMENTAIRE_ATELIER: '/ferme/atelier/cadre-reglementaire',
  /** Les enlèvements d'équarrissage (Équarrissage › Enlèvements). */
  ENLEVEMENTS: '/ferme/atelier/enlevements',
  /** La fiche d'un enlèvement d'équarrissage (sans identifiant : un nouveau). */
  enlevement: (id?: string) => `/ferme/atelier/enlevement${id ? `?id=${id}` : ''}` as const,
  /** Le rapport d'essais d'une visite vétérinaire (`visite` : la facture du vétérinaire) : ses documents téléversés. */
  rapportEssais: (visite: string) => `/ferme/atelier/rapport-essais?visite=${visite}` as const,
  /** Un lot ouvert depuis la Production (viande) : le même écran, mais l'onglet du bas reste Production au lieu de passer à Cheptel. */
  lotDeProduction: (id: string) => `/ferme/atelier/lot?id=${id}` as const,
  /** Le lot ouvert depuis la Comptabilité (une vente, une dépense) : il reste dans la Comptabilité. */
  lotDeComptabilite: (id: string) => `/comptabilite/lot?id=${id}` as const,
  traitement: (id: string) => `/cheptel/traitement?id=${id}` as const,
  /** Les réglages du cheptel : UGB, primes, effectif déclaré. */
  CHEPTEL_REGLAGES: '/ferme/gestion/reglages',
  CHEPTEL_AJOUT_RAPIDE: '/cheptel/ajout-rapide',
  CHEPTEL_NOUVELLE: '/cheptel/nouvelle',
  CHEPTEL_NAISSANCE_NOUVELLE: '/cheptel/naissance-nouvelle',
  /** Déclarer un décès : la boucle, la cause (dont « perdue en montagne »), le jour, et l'équarrissage. */
  CHEPTEL_DECES: '/cheptel/deces',

  // L'onglet Santé d'un élevage : alimentation, vétérinaire, contrôles
  SANTE_ALIMENTATION: '/sante/alimentation',
  /** La fiche d'une visite vétérinaire (son formulaire, avec ses fichiers) : les visites viennent des dépenses vétérinaires. */
  santeVisite: (id: string) => `/sante/veterinaire/visite?id=${id}` as const,
  /** La liste des contrôles d'une famille (surface, animaux : dans le Cheptel ; laitier, analyses : dans Production ; partenaires : dans Commercial). */
  santeControles: (famille: string) => `${baseControles(famille)}/liste?famille=${famille}` as const,
  /** La liste des contrôles d'une famille, ouverte sur l'un de ses onglets (la santé, les boucles, les contrôles des animaux). */
  santeControlesOnglet: (famille: string, onglet: string) =>
    `${baseControles(famille)}/liste?famille=${famille}&onglet=${onglet}` as const,
  /** Un nouveau contrôle, de la famille donnée. */
  santeControleNouveau: (famille: string) => `${baseControles(famille)}/nouvelle?famille=${famille}` as const,
  /** Un document d'un contact (courrier, contrat, aide…), ouvert depuis sa fiche : il reste dans la section Contacts (nouveau sans identifiant, sinon modifié). */
  contactContenu: (groupementId: string, id?: string) =>
    `/comptabilite/contacts/contenu?groupementId=${groupementId}${id ? `&id=${id}` : ''}` as const,
  /** Un contrat d'assurance (nouveau sans identifiant, sinon modifié) : de l'assureur donné, et du véhicule quand on le souscrit depuis sa fiche. */
  contratAssureur: (options: { fournisseur?: string; id?: string; vehicule?: string } = {}) => {
    const parametres = Object.entries(options)
      .filter(([, valeur]) => !!valeur)
      .map(([cle, valeur]) => `${cle}=${encodeURIComponent(valeur as string)}`)
      .join('&');
    return `/comptabilite/contacts/contrat${parametres ? `?${parametres}` : ''}` as const;
  },
  /** Un dossier d'un contact (un organisme, une association) : ses dossiers et ses contenus. */
  contactDossier: (contactId: string, dossierId: string) =>
    `/comptabilite/contacts/dossier?contact=${contactId}&dossier=${dossierId}` as const,
  /** Un groupement : ses contenus. */
  santeGroupement: (id: string) => `${DOSSIER_PARTENAIRES}/groupement?id=${id}` as const,
  /** Un contenu d'un groupement (nouveau sans identifiant, sinon modifié). */
  santeContenuGroupement: (groupementId: string, id?: string) =>
    `${DOSSIER_PARTENAIRES}/contenu?groupementId=${groupementId}${id ? `&id=${id}` : ''}` as const,
  /** Un contrôle (un terrain…) qu'on modifie. */
  santeControleModifier: (famille: string, id: string) =>
    `${baseControles(famille)}/nouvelle?famille=${famille}&id=${id}` as const,

  // L'onglet Production d'un élevage : fromages, viande vendue, contrôle laitier, groupements
  PRODUCTION: '/ferme/atelier',
  /** La liste des écritures, réduite à celles données (leurs identifiants) et rangées par tiers : « 24 autres écritures » d'un lieu de la ferme. */
  comptabiliteDuLieu: (ids: readonly string[], titre: string) =>
    `/comptabilite/liste?ecritures=${[...new Set(ids)].join(';')}&titre=${encodeURIComponent(titre)}` as const,
  /** La page d'un lieu de la carte de la ferme qui a un tiers (pompe, vétérinaire, foin et maïs, organismes, équarrissage, abattoir, boucherie). */
  lieu: (cle: string) => `/ferme/atelier/lieu/${cle}` as const,
  /** L'adresse de base d'un lieu : celle de l'accueil quand le lieu s'ouvre depuis une tuile de l'accueil, sinon celle de la ferme. */
  baseDuLieu: (adresse: string): string => (adresse.startsWith('/accueil/lieu') ? '/accueil/lieu' : '/ferme/atelier/lieu'),
  /** Une fiche ouverte depuis un lieu : elle prend son adresse, puis le type de la fiche et son identifiant (`abattoir/contact/12`). */
  detailDuLieu: (base: string, cle: string, type: string, ...ids: string[]) => [base, cle, type, ...ids].join('/'),
  /** La fiche d'une chèvre ouverte depuis le lieu des animaux : elle garde cette adresse. */
  ficheChevreDuLieu: (id: string) => `/ferme/atelier/lieu/animaux/${id}` as const,
  /** Le tableau détaillé d'une sorte de boucles (son article de l'inventaire, ex. « boucle:rouges »). */
  bouclesSorte: (article: string) => `/cheptel/boucles-sorte?article=${encodeURIComponent(article)}` as const,
  /** La fiche d'une boucle : sa sorte (son article) et son numéro. */
  bouclesDetail: (article: string, numero: string) =>
    `/cheptel/boucle-detail?article=${encodeURIComponent(article)}&numero=${encodeURIComponent(numero)}` as const,
  /** La laiterie : le lait, sa qualité, le récolteur (contacts et factures). */
  PRODUCTION_LAITERIE: '/ferme/atelier/laiterie',
  /** La page de la production de lait : le lait par animal et par traite. */
  PRODUCTION_LAIT: '/ferme/gestion/lait',
  PRODUCTION_FROMAGES: '/ferme/atelier/fromages',
  PRODUCTION_CHARCUTERIE: '/ferme/atelier/charcuterie',
  /** Les plats préparés : leur stock et leurs lots. */
  PRODUCTION_PLATS: '/ferme/atelier/plats',
  /** Les savons au lait de chèvre : leur stock et leurs lots. */
  PRODUCTION_SAVONS: '/ferme/atelier/savons',
  /** Le dossier réglementaire d'un savon (DIP, rapport de sécurité, notification CPNP…). */
  productionSavonDossier: (article: string) => `/ferme/atelier/savon-dossier?article=${encodeURIComponent(article)}` as const,
  /** Les lots de l'atelier : fromages, viande, boucherie / charcuterie, plats préparés. */
  PRODUCTION_LOTS: '/ferme/atelier/lots',
  /** Les analyses d'un produit fini (`produit` : fromage, charcuterie, plat ou savon), et une analyse (nouvelle sans identifiant, sinon modifiée). */
  analysesProduit: (produit: string) => `/ferme/atelier/analyses-produit?produit=${produit}` as const,
  /** Les critères d'analyse d'un produit (`produit`) : ceux que ses analyses notent, à ajouter ou à retirer. */
  criteresAnalyses: (produit: string) => `/ferme/atelier/criteres-analyses?produit=${produit}` as const,
  /** Un critère personnalisé d'un produit : nouveau sans identifiant, sinon celui dont on donne l'identifiant. */
  critereAnalyse: (produit: string, id?: string) => `/ferme/atelier/critere-analyse?produit=${produit}${id ? `&id=${id}` : ''}` as const,
  /** Un contrôle d'un produit : nouveau sans identifiant, sinon celui dont on donne l'identifiant. */
  controleProduit: (produit: string, id?: string) =>
    `/ferme/atelier/controle-produit?produit=${produit}${id ? `&id=${id}` : ''}` as const,
  analyseProduit: (produit: string, id?: string, fabrication?: string) =>
    `/ferme/atelier/analyse-produit?produit=${produit}${id ? `&id=${id}` : ''}${fabrication ? `&fabrication=${encodeURIComponent(fabrication)}` : ''}` as const,
  /** La bibliothèque de recettes de l'atelier (fromages, charcuterie, plats préparés, savons). */
  PRODUCTION_RECETTES: '/ferme/atelier/recettes',
  /** Ajouter une recette (avec le produit à préchoisir) ou modifier celle dont on donne l'identifiant. */
  productionRecette: (id?: string, produit?: string) =>
    `/ferme/atelier/recette${id || produit ? `?${[id ? `id=${id}` : '', produit ? `produit=${produit}` : ''].filter(Boolean).join('&')}` : ''}` as const,
  /** Le registre des analyses de l'atelier : les fabrications (fromages, charcuterie, plats, savons) et leurs analyses. */
  PRODUCTION_REGISTRE_ANALYSES: '/ferme/atelier/registre-analyses',
  /** La fabrication et le rappel d'un produit suivi par lot (`produit` : fromage ou charcuterie). */
  productionFabrication: (produit: string) => `/ferme/atelier/fabrication?produit=${produit}` as const,
  /** Fabriquer un fromage ou de la charcuterie en très grands boutons (le produit, les litres de lait, combien). */
  /** Imprimer des étiquettes en très grands boutons (le produit, sa fabrication, combien). */
  PRODUCTION_ETIQUETTES_SIMPLE: '/ferme/documents/imprimer/etiquettes',
  /** Les ventes, en tuiles : on choisit le produit vendu (dont la viande à vendre et la viande à facturer). */
  PRODUCTION_VENTES_SIMPLE: '/ferme/documents/vente',
  /** Le cadre réglementaire de la fromagerie en tuiles : une démarche par tuile, ouverte en pleine page. */
  PRODUCTION_CADRE_SIMPLE: '/ferme/atelier/cadre-simple',
  /** Scanner un lot : ce qu'on sait du lot dont on lit le numéro. */
  PRODUCTION_SCAN_LOT_SIMPLE: '/ferme/atelier/scan-lot-simple',
  /** Les lots de viande du mode normal, sans onglets : `afacturer` (à facturer et facturée) ou `avendre` (à vendre et vendue). */
  /** Les lots d'un produit (`fromage`, `charcuterie`, `plat`, `savon`) en lecture seule : le mode normal. */
  productionLotsSimple: (produit: string) => `/ferme/atelier/lots-simple?produit=${produit}` as const,
  productionLotsViandeSimple: (quoi: 'afacturer' | 'avendre') => `/ferme/atelier/lots-viande-simple?quoi=${quoi}` as const,
  productionFabricationSimple: (produit: string) => `/ferme/atelier/fabrication-simple?produit=${produit}` as const,
  productionRappel: (produit: string) => `/ferme/atelier/rappel?produit=${produit}` as const,
  PRODUCTION_RAPPELS_LOTS: '/ferme/atelier/rappels-lots',
  PRODUCTION_VIANDE: '/ferme/documents/viande',
  /** Les œufs vendus (les poules). */
  PRODUCTION_OEUFS: '/ferme/atelier/oeufs',
  PRODUCTION_STATISTIQUES: '/ferme/atelier/statistiques',

  /** L'onglet Commercial d'un élevage : ventes et clients, tarifs, commandes et livraisons, circuits de vente. */
  COMMERCIAL: '/commercial',
  COMMERCIAL_VENTES: '/plus/ventes',
  /** Les ventes ouvertes sur une vue : « encaisser » (les paiements en attente) ou « relancer » (les clients à relancer). */
  commercialVentes: (vue: 'encaisser' | 'relancer') => `/plus/ventes?vue=${vue}` as const,
  COMMERCIAL_TARIFS: '/commercial/tarifs',
  COMMERCIAL_COMMANDES: '/ferme/documents/commandes',
  /** Les groupes à venir (les visites prévues, par groupe) : la page « Groupes » des Visites. */
  COMMERCIAL_GROUPES: '/plus/groupes',
  COMMERCIAL_CIRCUITS: '/commercial/circuits',
  /** Les pages simples de l'accueil du public (tuiles) : nouvelle visite, visites, formules, obligations. */
  COMMERCIAL_VISITE_SIMPLE: '/plus/visite-simple',
  COMMERCIAL_VISITES_SIMPLE: '/plus/visites-simple',
  /** La page Agritourisme (les tuiles des visites : nouvelle visite, aujourd'hui, encaisser, formules, groupes, accueil du public). */
  VISITES: '/visites',
  COMMERCIAL_FORMULES_SIMPLE: '/plus/formules-simple',
  COMMERCIAL_ACCUEIL_PUBLIC_SIMPLE: '/plus/accueil-public-simple',
  /** L'agritourisme : les visites, une visite (nouvelle ou celle dont on donne l'identifiant), les formules. */
  COMMERCIAL_AGRITOURISME: '/plus/agritourisme',
  COMMERCIAL_VISITE: '/plus/visite',
  /** La fiche d'une visite : sous l'agritourisme de Plus. */
  visiteAgritourisme: (id: string) => `/plus/agritourisme/${id}` as const,
  /** La fiche d'une visite ouverte depuis les ventes : elle garde l'adresse des ventes. */
  visiteDesVentes: (id: string) => `/plus/ventes/visite/${id}` as const,
  /** La fiche d'une vente ouverte depuis les ventes. */
  venteDesVentes: (id: string) => `/plus/ventes/vente/${id}` as const,
  COMMERCIAL_FORMULES: '/plus/formules',
  /** Les démarches pour accueillir du public à la ferme. */
  COMMERCIAL_ACCUEIL_PUBLIC: '/ferme/documents/imprimer/accueil-public',
  /** L'accueil du public ouvert depuis Plus (les Visites) : sous Plus, sa flèche y revient. */
  PLUS_ACCUEIL_PUBLIC: '/plus/accueil-public',
  COMMERCIAL_FORMULE: '/plus/formule',
  formuleAgritourisme: (id: string) => `/plus/formules/${id}` as const,
  /** Une nouvelle commande, ou celle dont on donne l'identifiant. */
  COMMERCIAL_COMMANDE: '/ferme/documents/commandes/nouvelle',
  commande: (id: string) => `/ferme/documents/commandes/${id}` as const,

  COMPTABILITE: '/comptabilite',
  /** La liste des écritures (la page d'accueil de la comptabilité est le menu `COMPTABILITE`). */
  COMPTABILITE_LISTE: '/comptabilite/liste',
  /** Le conditionnement des fromages : les emballages consommés à chaque vente (réglage de l'inventaire). */
  COMPTABILITE_CONDITIONNEMENT: '/comptabilite/conditionnement',
  /** L'inventaire : le menu des stocks et du conditionnement des fromages (dans la comptabilité). */
  COMPTABILITE_INVENTAIRE: '/comptabilite/inventaire',
  /** Les stocks (la liste de l'inventaire) ; `stockDepuis` les ouvre depuis un formulaire en cours. */
  COMPTABILITE_STOCKS: '/comptabilite/stocks',
  /** Les réglages de la comptabilité : plan comptable, mode simple ou avancé, rappels de déclaration. */
  COMPTABILITE_REGLAGES: '/comptabilite/reglages',
  COMPTABILITE_TAUX: '/comptabilite/taux',
  COMPTABILITE_NOUVELLE: '/comptabilite/nouvelle',
  COMPTABILITE_DETAIL: '/comptabilite/detail',
  FISCALITE: '/comptabilite/fiscalite',
  FISCALITE_IMPOTS: '/comptabilite/fiscalite-impots',
  FISCALITE_RSA: '/comptabilite/fiscalite-rsa',
  FISCALITE_RSA_TRIMESTRIELLE: '/comptabilite/fiscalite-rsa-trimestrielle',
  FISCALITE_RSA_ANNUELLE: '/comptabilite/fiscalite-rsa-annuelle',
  TVA: '/comptabilite/tva',
  RENTABILITE: '/comptabilite/rentabilite',
  COMPTABILITE_TRESORERIE: '/comptabilite/tresorerie',
  COMPTABILITE_TRESORERIE_REGLAGES: '/comptabilite/tresorerie-reglages',
  /** Les contacts : clients et fournisseurs en une seule liste. */
  CONTACTS: '/comptabilite/contacts',
  /** La rubrique Contacts (la barre du bas) : sa liste, à l'adresse de base. */
  CONTACTS_ACCUEIL: '/contacts',
  CONTACT_NOUVEAU: '/comptabilite/contacts/nouveau',
  ficheContact: (id: string) => `/comptabilite/contacts/${id}` as const,
  /** La fiche d'un contact ouverte depuis une liste : elle garde l'adresse de la liste (les Contacts, ou la Comptabilité). */
  ficheContactDe: (adresseCourante: string, id: string) =>
    `${adresseCourante.startsWith('/contacts') ? '/contacts' : '/comptabilite/contacts'}/${id}` as const,
  FOURNISSEURS: '/comptabilite/fournisseurs',
  FOURNISSEUR_NOUVEAU: '/comptabilite/fournisseurs/nouveau',
  /** Les fournisseurs, ouverts depuis un formulaire en cours : `retour` est l'adresse où la flèche de retour ramène. */
  fournisseursDepuis: (retour: string) =>
    `/comptabilite/fournisseurs?retour=${encodeURIComponent(retour)}` as const,
  CLIENTS: '/comptabilite/clients',
  /** Les clients, ouverts depuis un formulaire en cours : `retour` est l'adresse où la flèche de retour ramène. */
  clientsDepuis: (retour: string): string => `${ROUTES.CLIENTS}?retour=${encodeURIComponent(retour)}`,
  CLIENT_NOUVEAU: '/comptabilite/clients/nouveau',
  COMPTES_PCG: '/comptabilite/comptes-pcg',
  /** Le plan comptable général en consultation : tous les comptes et de quoi choisir en cas de doute. */
  PLAN_COMPTABLE: '/comptabilite/plan-comptable',
  /** Les comptes du plan comptable, ouverts depuis un écran en cours : `retour` est l'adresse où la flèche de retour ramène ; `categorie` (une catégorie de l'inventaire) limite la liste aux comptes qu'elle autorise. */
  comptesPcgDepuis: (retour: string, categorie?: string) =>
    `/comptabilite/comptes-pcg?retour=${encodeURIComponent(retour)}${categorie ? `&categorie=${encodeURIComponent(categorie)}` : ''}` as const,
  COMPTE_PCG_NOUVEAU: '/comptabilite/comptes-pcg/nouveau',

  ficheChevre: (id: string) => `/cheptel/${id}` as const,
  /** La fiche d'une chèvre ouverte depuis la Viande : elle garde l'adresse de la Viande. */
  viandeChevre: (id: string) => `/ferme/documents/viande/chevre/${id}` as const,
  /** La fiche d'un animal ouverte depuis une liste (les naissances, l'historique, la viande…) : la flèche de retour y ramène. */
  ficheChevreDepuis: (id: string, retour: string) => `/cheptel/${id}?retour=${encodeURIComponent(retour)}` as const,
  ficheFacture: (id: string) => `/comptabilite/facture/${id}` as const,
  /** La fiche d'une facture ouverte d'un écran précis : sa flèche de retour y ramène. */
  ficheFactureDepuis: (id: string, retour: string) => `/comptabilite/facture/${id}?retour=${encodeURIComponent(retour)}` as const,
  ficheVente: (id: string) => `/comptabilite/vente/${id}` as const,
  /** La fiche d'une vente de la Viande : elle garde l'adresse de la Viande. */
  viandeVente: (id: string) => `/ferme/documents/viande/vente/${id}` as const,
  /** La facture de vente regroupée (ses produits partagent ce numéro de facture). */
  factureDeVente: (numero: string) => `/comptabilite/facture-vente?numero=${encodeURIComponent(numero)}` as const,
  /** La fiche d'une vente ouverte d'un écran précis : sa flèche de retour y ramène (Production › Viande, par exemple). */
  ficheVenteDepuis: (id: string, retour: string) => `/comptabilite/vente/${id}?retour=${encodeURIComponent(retour)}` as const,
  ficheFournisseur: (id: string) => `/comptabilite/fournisseurs/${id}` as const,
  ficheClient: (id: string) => `/comptabilite/clients/${id}` as const,
  /** Les documents d'identification et d'installation de l'exploitation (Mon établissement), et l'un d'eux (nouveau sans identifiant). */
  DOCUMENTS_IDENTIFICATION: '/documents-identification',
  documentIdentification: (id?: string) =>
    (id ? `/document-identification?id=${id}` : '/document-identification') as string,
  // Les données (écrans ouverts depuis l'onglet Organisation)
  ORGANISATION_ETABLISSEMENT: '/plus/organisation-etablissement',
  ORGANISATION_DONNEES: '/plus/organisation-donnees',
  ORGANISATION_REGLES: '/plus/organisation-regles',
  ORGANISATION_TIERS: '/plus/organisation-tiers',
  ORGANISATION_LISTES: '/plus/organisation-listes',
  /** Les catégories de contact : celles des recettes (clients), celles des dépenses (fournisseurs). */
  CONTACTS_CATEGORIES_RECETTES: '/contacts/categories-recettes',
  CONTACTS_CATEGORIES_DEPENSES: '/contacts/categories-depenses',
  EXPORT_DONNEES: '/ferme/documents/envoyer/export',
  PDF_DONNEES: '/plus/pdf-donnees',
  SAUVEGARDE_LOCALE: '/ferme/documents/envoyer/sauvegarde',
  COPIES_AUTOMATIQUES: '/plus/copies-automatiques',
  GOOGLE_DRIVE: '/plus/google-drive',
  /** L'administration : les comptes, leurs rôles et exploitations, et les saisies des utilisateurs à valider (modérateur seul). */
  /** Sous la rubrique Plus, comme toutes les pages qu'elle regroupe. */
  ADMINISTRATION: '/plus/administration',
  /** L'historique des saisies décidées (validées ou refusées), avec sa recherche. */
  ADMINISTRATION_HISTORIQUE: '/plus/administration-historique',
  /** Les saisies à valider (les modifications des utilisateurs), sous la rubrique Plus. */
  SAISIES_A_VALIDER: '/plus/saisies-a-valider',
  dossierClient: (id: string) => `/clients/dossiers/${id}` as const,
  sousDossier: (id: string) => `/clients/sous-dossier/${id}` as const,
  elementNouveau: (dossierId: string) => `/clients/element/nouveau?dossierId=${dossierId}` as const,
  element: (id: string) => `/clients/element/${id}` as const,
  // Journal de trading (activité financière)
  JOURNAL_TRADING: '/clients/journal',
  tradeNouveau: '/clients/trade/nouveau',
  trade: (id: string) => `/clients/trade/${id}` as const,
  // Gestion du gîte (association)
  CLIENTS_DOSSIERS: '/clients/dossiers-clients',
  GITE: '/clients/gite',
  /** L'historique des réservations du gîte (année active), ouvert sur une réservation quand `sejour` est donné. */
  giteHistorique: (sejour?: string) =>
    `/clients/gite/historique${sejour ? `?sejour=${sejour}` : ''}` as const,
  /** L'écran d'une activité annexe du gîte. */
  annexe: (id: string) => `/clients/annexe/${id}` as const,
  /** Les tickets d'un jour d'une activité qui a le calendrier des repas (le restaurant). */
  annexeJour: (id: string, jour: string) => `/clients/annexe/${id}?jour=${jour}` as const,
  STOCK_STATISTIQUES: '/comptabilite/stock-statistiques',
  /** La structure des listes de l'inventaire (ajouter des listes aux catégories). */
  STOCK_STRUCTURE: '/comptabilite/stock-structure',
  /**
   * Le stock ouvert depuis un formulaire en cours : `retour` est l'adresse de ce formulaire (le stock affiche alors une
   * flèche pour y revenir), `onglet` l'onglet à ouvrir (les aliments, par exemple) et `espece` l'animal à regarder.
   */
  stockDepuis: (retour: string, onglet?: string, espece?: string) =>
    `/comptabilite/stocks?${onglet ? `onglet=${onglet}&` : ''}${espece ? `espece=${espece}&` : ''}retour=${encodeURIComponent(retour)}` as const,
  /** L'historique du stock, ouvert sur un animal (ou sur tous quand `espece` est absent). */
  stockHistorique: (espece?: string) =>
    `/comptabilite/stock-historique${espece ? `?espece=${espece}` : ''}` as const,
  /** Le contenu d'une catégorie du stock (ses articles), ouvert depuis le choix de la catégorie. */
  STOCK_CATEGORIE: (categorie: string) => `/comptabilite/stock-categorie?categorie=${categorie}` as const,
  /** Les articles rangés dans une activité annexe (fromage, charcuterie, plat préparé, savon, agritourisme). */
  STOCK_ACTIVITE_ANNEXE: (activite: string) => `/comptabilite/stock-activite?activite=${activite}` as const,
  giteJour: (date: string) => `/clients/gite/jour/${date}` as const,
  sejourNouveau: (chambre: number, date: string) =>
    `/clients/gite/sejour/nouveau?chambre=${chambre}&date=${date}` as const,
  /** Un nouveau séjour prérempli d'après un séjour existant (sans son historique de paiement). */
  sejourCopie: (id: string) => `/clients/gite/sejour/nouveau?copie=${id}` as const,
  sejour: (id: string) => `/clients/gite/sejour/${id}` as const,
  /** La fiche d'un compte ; `espece` : l'espèce que la liste filtrait (retirer le compte ne vaut alors que pour elle). */
  ficheComptePcg: (id: string, espece?: string) =>
    `/comptabilite/comptes-pcg/${id}${espece ? `?espece=${espece}` : ''}` as const,
} as const;
