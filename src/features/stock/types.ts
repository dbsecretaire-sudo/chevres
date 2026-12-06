import type { GENRE_ARTICLE, ORIGINE_MOUVEMENT, TYPE_LAIT_FROMAGE } from '@/shared/constants/stock';
import type { ValeurDe } from '@/shared/constants/valeurDe';
import type { PieceJointe } from '@/features/fichiers/types';

export type GenreArticle = ValeurDe<typeof GENRE_ARTICLE>;

/** Un mouvement du stock : une quantité ajoutée (positive) ou retirée (négative) d'un article, à une date. */
export interface MouvementStock {
  id: string;
  /** L'article touché : « fromage:frais », « emballage:sac_plastique »… (voir cleArticle). */
  article: string;
  date: string;
  delta: number;
  origine: ValeurDe<typeof ORIGINE_MOUVEMENT>;
  /** La vente qui a créé ce mouvement : il suit ses modifications et disparaît avec elle. */
  venteId?: string;
  /** La facture d'alimentation qui a créé ce mouvement : il suit ses modifications et disparaît avec elle. */
  factureId?: string;
  /**
   * Une remise à zéro faite toute seule à l'arrivée d'une facture d'aliment (ce qui restait de l'ancienne livraison est
   * consommé) : elle compte dans le « consommé » mais n'encombre pas la liste de l'historique.
   */
  automatique?: boolean;
  /** La boucle posée qui a créé ce mouvement (un retrait d'une boucle) : il se refait à chaque synchronisation avec le cheptel. */
  boucleId?: string;
  /** Pour des fromages fabriqués : les litres de lait qu'il a fallu (facultatif), pour connaître le lait par fromage. */
  litres?: number;
}

/** Un article ajouté par l'utilisateur, avec le nom qu'il veut (un fromage, un emballage ou du matériel de plus). */
export interface ArticleStock {
  id: string;
  genre: GenreArticle;
  nom: string;
  /** L'espèce pour laquelle l'article est tenu ; absente : pour toutes les activités de l'exploitation (le cas d'office). */
  activite?: string;
  /** Pour un article personnalisé : la liste (de la structure des catégories) qui le contient. */
  listeId?: string;
}

/**
 * Une liste que l'utilisateur ajoute à une catégorie de l'inventaire. Elle correspond impérativement à un compte du plan
 * comptable (6 chiffres, dont les premiers sont ceux que la catégorie autorise).
 */
export interface ListeInventaire {
  id: string;
  /** La catégorie d'office (« produits_finis »…) ou une catégorie ajoutée (« perso:… », voir CategorieInventairePerso). */
  categorie: string;
  nom: string;
  /** Le numéro du compte du plan comptable de la liste. */
  compte: string;
  /** Le libellé du compte au moment du choix (affiché sous le titre de la liste). */
  libelleCompte: string;
  /** Les espèces pour lesquelles la liste est retirée de l'inventaire (le compte a été retiré pour elles) ; elle reste pour les autres. */
  masquePour?: string[];
}

/**
 * Une catégorie que l'utilisateur ajoute à l'inventaire, au même titre que « 32. Autres approvisionnements » : son nom, sa
 * classe du plan comptable et les débuts de compte (de 2 à 6 chiffres) que ses listes peuvent avoir.
 */
export interface CategorieInventairePerso {
  id: string;
  nom: string;
  /** Le numéro de classe affiché devant le nom (« 36 »). */
  classe: string;
  /** Les débuts de compte autorisés pour ses listes (« 701 », « 21 »). */
  prefixes: string[];
}

/** Ce qu'on a changé d'une catégorie d'office : seulement ce qui diffère de l'origine. */
export interface ReglageCategorie {
  nom?: string;
  classe?: string;
  /** Les débuts de compte que ses listes peuvent avoir. */
  prefixes?: string[];
}

/** Une boucle de l'inventaire : son numéro, d'où elle vient (l'achat) et, quand elle est posée, sur quel animal. */
export interface BoucleStock {
  id: string;
  /** L'article de l'inventaire (« boucle:boucles » ou « boucle:rouges »). */
  article: string;
  /** Le numéro, tel qu'il s'écrit sur l'animal (sans l'indicatif de marquage). */
  numero: string;
  /** L'espèce dont la boucle est (chaque espèce a ses boucles) ; absente d'une ancienne boucle : l'espèce par défaut de l'établissement. */
  espece?: string;
  /** La date de l'achat (celle de la facture) ; absente d'une boucle ajoutée depuis la fiche d'un animal. */
  dateAchat?: string;
  /** Vrai pour une boucle ajoutée toute seule quand un animal a été enregistré avec un numéro absent de l'inventaire. */
  depuisCheptel?: boolean;
  /** La facture d'achat qui a créé la boucle : la boucle suit ses modifications et disparaît avec elle. */
  factureId?: string;
  /** Posée : l'animal qui la porte, et la date de pose (celle du bouclage de l'animal, quand elle est renseignée). */
  chevreId?: string;
  datePose?: string;
  /** Une exception notée à la main, en texte libre (commandée en trop, jamais posée…). */
  remarque?: string;
}

/**
 * Un fromage identifié, comme une chèvre : son numéro de lot, sa fabrication et, quand il est sorti du stock, sa vente (la date et
 * la vente) ou son rappel. Un fromage est contrôlé avant d'être vendu : la case « contrôle ok ».
 */
export interface LotFromage {
  id: string;
  /** L'article de l'inventaire (« fromage:frais »…). */
  article: string;
  /** Le numéro du lot : celui du fromage. */
  numero: string;
  dateFabrication: string;
  /** Le mouvement de stock de la fabrication (celui qui a fait entrer ses lots, avec le lait utilisé) : sa date suit celle de la fabrication. */
  mouvementId?: string;
  /** Vendu : la date de la vente et la vente (les fromages d'une vente se choisissent dans son formulaire). */
  dateVente?: string;
  venteId?: string;
  /** Rappelé : la date du rappel. Un fromage rappelé n'est plus au stock. */
  dateRappel?: string;
  /** Le rappel est validé (fait) : la date de la validation. */
  dateRappelValide?: string;
  /** Le contrôle du fromage est bon. */
  controleOk?: boolean;
  /** Un fromage : salé ou non, et son lait (cru, pasteurisé, UHT). Ils changent la DLC ; ils se disent à la fabrication. */
  sale?: boolean;
  lait?: ValeurDe<typeof TYPE_LAIT_FROMAGE>;
  /** Réservé pour un client particulier : le lot reste en stock jusqu'à sa vente. */
  reservation?: { client: string; clientId?: string; date: string };
  /** Le poids net de la pièce, pesé à la vente (kg) : il figure sur son étiquette. */
  poidsNetKg?: number;
  /** Le prix de la pièce vendue (€) : il figure sur son étiquette. */
  prixPiece?: number;
}

/** Un ingrédient d'une fabrication de plats : l'article du stock, la quantité sortie, et les lots (numéros) choisis quand il en a. */
export interface IngredientDePlat {
  article: string;
  quantite: number;
  lotIds: string[];
}

/**
 * Ce qu'on sait d'une fabrication de plats préparés (conserves, bocaux), gardé une seule fois pour tous ses lots (ils partagent son `mouvementId`) :
 * la stérilisation, la date de durabilité minimale et les ingrédients sortis du stock.
 */
export interface FabricationDePlats {
  /** Le jour de la stérilisation (AAAA-MM-JJ) ; absent : celui de la fabrication. */
  dateSterilisation?: string;
  /** La date de durabilité minimale (AAAA-MM-JJ) : « à consommer de préférence avant ». */
  ddm?: string;
  /** Les jours où un échantillon de cette fabrication est parti à un laboratoire d'analyses (AAAA-MM-JJ) : l'analyse suivante se compte à partir du dernier. */
  analyses?: string[];
  /** Un savon : le jour de la saponification (AAAA-MM-JJ), et la fin de sa cure (AAAA-MM-JJ) : avant elle, le lot n'est pas vendable. */
  dateSaponification?: string;
  finCure?: string;
  /** Un savon : les litres de lait de chèvre pris dans le stock de lait de l'exploitation (notés sur le mouvement d'entrée des lots). */
  litresLait?: number;
  /** Des notes sur la fabrication : l'explicatif de la recette (le cahier des charges d'une AOP, un tour de main…). */
  notes?: string;
  ingredients: IngredientDePlat[];
}

/** Une étape du dossier réglementaire d'un savon (DIP, rapport de sécurité, notification CPNP…) : faite ou non, sa date, sa référence et ses pièces. */
export interface EtapeReglementaire {
  fait?: boolean;
  /** AAAA-MM-JJ : la date de l'étape (de la notification, du rapport…). */
  date?: string;
  /** Un numéro ou un nom : celui de la notification CPNP, de l'évaluateur de la sécurité… */
  reference?: string;
  fichiers?: PieceJointe[];
}

/**
 * Une recette de la bibliothèque (plats préparés, savons) : ce qu'on retape à chaque fabrication, gardé pour la reprendre d'un appui. Les lots d'ingrédients ne s'y
 * trouvent pas : ils changent d'une fabrication à l'autre (les plus anciens sont cochés d'office).
 */
export interface RecetteDeFabrication {
  id: string;
  /** Le produit : « fromage », « charcuterie », « plat » ou « savon ». */
  produit: string;
  /** L'article de l'inventaire pour lequel elle est faite (le fromage frais, le crottin…) ; absent : elle vaut pour tout le produit. */
  article?: string;
  nom: string;
  /** L'explicatif de la recette : il remplit les notes de la fabrication. */
  notes?: string;
  /** Le nombre de pièces (bocaux, pains) d'une fabrication. */
  quantite?: number;
  /** Un savon : les litres de lait de chèvre, et les jours de cure après la saponification. */
  litresLait?: number;
  joursCure?: number;
  /** Un fromage qui s'affine (le vieux, le crottin, le brocciu) : les jours d'affinage. */
  joursAffinage?: number;
  /** La préparation, étape par étape. */
  etapes?: string[];
  /** Les ingrédients du stock, leur quantité et l'unité de cette quantité (celle de la recette, convertie à la fabrication). */
  ingredients: { article: string; quantite: number; unite?: string }[];
}

/** Le dossier réglementaire d'un savon (un produit cosmétique, règlement CE 1223/2009) : sa liste INCI et ses étapes. */
export interface DossierSavon {
  /** La liste des ingrédients dans l'ordre décroissant, en nomenclature INCI (celle de l'étiquette). */
  inci?: string;
  etapes: Record<string, EtapeReglementaire>;
}

/** Le lait produit un jour : son litrage (chèvres et brebis). */
export interface LaitJour {
  id: string;
  /** AAAA-MM-JJ */
  date: string;
  litres: number;
}

/**
 * Tout le stock d'un établissement : les mouvements (le niveau est leur somme), les articles ajoutés, et les emballages
 * consommés par fromage vendu quand ils ont été personnalisés (codes des emballages, d'office ou ajoutés).
 */
export interface ArchiveStock {
  mouvements: MouvementStock[];
  articles: ArticleStock[];
  /** Par fromage (son code, ou l'identifiant d'un fromage ajouté) : les emballages consommés par fromage vendu. */
  conditionnements: Record<string, string[]>;
  /**
   * Le conditionnement personnalisé pour une année : année → code du fromage → ses emballages. Il vaut pour cette année et les suivantes,
   * jusqu'à une nouvelle personnalisation ; les années d'avant gardent leur conditionnement (celui-ci, d'office, sinon).
   */
  conditionnementsParAnnee?: Record<string, Record<string, string[]>>;
  /** L'ordre choisi des articles de chaque genre (leurs identifiants) : ceux qui n'y sont pas suivent, dans l'ordre d'office. */
  ordres: Partial<Record<GenreArticle, string[]>>;
  /** Le nom choisi pour un article d'office (fromage, emballage ou matériel de départ), par identifiant d'article. */
  noms: Record<string, string>;
  /**
   * L'activité concernée réglée sur un article (par identifiant d'article) : « » pour toutes les activités, une espèce, ou une activité annexe.
   * Absente : l'article suit son type (les articles d'office) ou reste pour toutes les activités (les articles ajoutés).
   */
  activites?: Record<string, string>;
  /** L'image choisie par l'utilisateur pour une carte (par identifiant d'article) : elle remplace le dessin d'origine ; le fichier est rangé dans l'appareil. */
  images?: Record<string, PieceJointe>;
  /** Le lait produit, jour par jour. */
  lait: LaitJour[];
  /** Le prix de vente d'un fromage ou d'une viande (€, par identifiant d'article) : il préremplit le prix d'une vente. */
  prix: Record<string, number>;
  /** Le prix au kilo vif (€, par identifiant d'article) d'un animal vivant de réforme : le prix du poids vif d'une vente, quand on coche « vendu au poids vif » (le prix ci-dessus est celui de l'animal entier). */
  prixVif?: Record<string, number>;
  /** Les litres de lait qu'il faut pour un fromage (par identifiant d'article) : la fabrication en déduit le lait utilisé, et la rentabilité compare le fromage à la vente du lait. */
  litresParFromage?: Record<string, number>;
  /** L'unité de la quantité en stock d'un article (« kg », « g », « pièce », « cl », « L »), par identifiant d'article : le 25 du sel devient 25 kg. Absente : la quantité est nue. */
  unites?: Record<string, string>;
  /** La durée de conservation, en jours, d'un fromage ou d'un produit de boucherie / charcuterie : la DLC d'un lot est sa date de fabrication plus ces jours. La clé est l'identifiant de l'article (durée de base) ou, pour un fromage, « article|salé ou non|lait » (voir dlc.ts). */
  dureeDeVie?: Record<string, number>;
  /** Les listes que l'utilisateur a ajoutées aux catégories de l'inventaire. */
  listes?: ListeInventaire[];
  /** Les catégories que l'utilisateur a ajoutées à l'inventaire (avec leurs propres listes). */
  categories?: CategorieInventairePerso[];
  /** Ce que l'utilisateur a personnalisé d'une catégorie d'office (par identifiant) : il remplace le nom, le numéro ou les comptes d'origine. */
  reglagesCategories?: Record<string, ReglageCategorie>;
  /** Les boucles d'identification de l'inventaire, une par numéro. */
  boucles?: BoucleStock[];
  /** Les fromages identifiés (un par numéro de lot), fabriqués puis vendus ou rappelés. */
  lots?: LotFromage[];
  /** Les fabrications de plats préparés, par identifiant de mouvement (celui de l'entrée au stock de leurs lots). */
  platsFabriques?: Record<string, FabricationDePlats>;
  /** Les articles d'office supprimés par l'utilisateur (leur identifiant « genre:code ») : ils n'apparaissent plus. */
  masques?: string[];
  /** Les listes d'office retirées pour des espèces (section → espèces) : le compte de la liste a été retiré pour elles. */
  sectionsMasquees?: Record<string, string[]>;
  /** Vrai une fois la liste des matières alimentaires ajoutée à l'inventaire (voir avecListeDenrees) : supprimée ensuite, elle ne revient pas. */
  denreesAjoutees?: boolean;
  /** Vrai une fois la liste des matières premières des savons ajoutée à l'inventaire (voir avecListesDOffice). */
  matieresSavonAjoutees?: boolean;
  /** Le dossier réglementaire de chaque savon, par article (« savon:… »). */
  dossiersSavons?: Record<string, DossierSavon>;
  /** La bibliothèque de recettes des plats préparés et des savons. */
  recettes?: RecetteDeFabrication[];
  /**
   * Les mouvements automatiques désactivés, chacun avec la date (AAAA-MM-JJ) de sa désactivation : ils ne se font plus à partir de ce jour,
   * ceux d'avant restent comme ils étaient. Absent : les deux sont actifs.
   */
  sansAutomatique?: SansAutomatique;
  /** Les étiquettes déjà imprimées (le lot, combien, quand) : de quoi en réimprimer. */
  etiquettesImprimees?: EtiquetteImprimee[];
}

/** Une impression d'étiquettes : le lot dont elles portent le numéro, combien et le jour. */
export interface EtiquetteImprimee {
  id: string;
  lotId: string;
  nombre: number;
  date: string;
}

/** La balance du lait (ce qui est sorti sans être noté est ajouté au lait produit) et la remise à zéro des aliments à chaque achat : la date où chacune s'arrête. */
export interface SansAutomatique {
  lait?: string;
  aliments?: string;
}
