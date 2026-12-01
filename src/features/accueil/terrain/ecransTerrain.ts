import type { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { PRODUIT_A_LOTS } from '@/shared/constants/stock';
import { ROUTES } from '@/shared/constants/routes';
import { TEXTES } from '@/shared/textes';

/**
 * Les zones qui ouvrent un écran « terrain » : l'enclos (le troupeau), le travail du produit (l'atelier), la page des fabrications que l'atelier ouvre
 * (« Fabriquer » : les quatre produits), et l'agritourisme (l'accueil du public).
 */
export type ZoneTerrain = 'troupeau' | 'atelier' | 'fabriquer' | 'accueil';

export const ZONES_TERRAIN: readonly ZoneTerrain[] = ['troupeau', 'atelier', 'fabriquer', 'accueil'];

/** Un grand bouton de l'écran terrain : une seule action, lisible avec des gants. */
export interface TuileTerrain {
  cle: string;
  titre: string;
  icone: keyof typeof Ionicons.glyphMap;
  /** Quand il est donné, le dessin vient de cette famille et remplace `icone`. */
  iconeMci?: keyof typeof MaterialCommunityIcons.glyphMap;
  route: string;
  /** Le chiffre utile affiché sur le bouton (les animaux, les visites à venir…). */
  nombre?: number;
  /** Le chiffre est une alerte (à faire, qui manque) : il s'écrit en rouge. */
  alerte?: boolean;
  /** Une ligne de texte sous le titre (l'aliment par animal, sur la tuile des soins). */
  detail?: string;
  /** La tuile prend toute la largeur (deux colonnes). */
  large?: boolean;
  /** Une ligne de liste, et non une grande tuile : les réglages et les rubriques, sans chiffre. */
  ligne?: boolean;
  /** Le menu titré où range la ligne (« Gestion » par défaut) : Lots, Réglementation, Partenaires, Bilans, Argent… */
  groupe?: string;
  /** Une tuile du mode simple seulement : la page Chèvres du mode normal la montre, les grilles du mode avancé et ses menus non. */
  simpleSeulement?: boolean;
  /** Le nombre de pages que la tuile déroulée ouvre : écrit sous son titre (Gestion, Soin / traitement, Lots). */
  pages?: number;
}

/** Ce que les boutons comptent : ce que l'accueil sait déjà (voir useFermeAccueil). */
export interface ComptesTerrain {
  animaux?: number;
  naissances?: number;
  /** Les animaux en délai d'attente après un traitement. */
  delais: number;
  /** L'aliment moyen par animal et par jour, en grammes (affiché sur la tuile des soins). */
  grammesParAnimalParJour?: number;
  ventesSansDocument: number;
  lotsAFacturer: number;
  /** Les animaux abattus qui restent à facturer à un client. */
  viandeAFacturer: number;
  /** Les animaux sans boucle à vendre. */
  viandeAVendre: number;
  lotsARappeler: number;
  stockNegatif: boolean;
  visitesAVenir: number;
}

/** Aucun chiffre sur les tuiles : le mode normal n'en a pas besoin. */
export const COMPTES_VIDES: ComptesTerrain = {
  delais: 0,
  ventesSansDocument: 0,
  lotsAFacturer: 0,
  viandeAFacturer: 0,
  viandeAVendre: 0,
  lotsARappeler: 0,
  stockNegatif: false,
  visitesAVenir: 0,
};

const T = TEXTES.accueil.ferme.terrain.tuiles;

/**
 * Les menus de l'Historique (naissances, sorties, soins, lots, stock, rappels…) : ils s'affichent directement dans le groupe « Historique » de la page
 * Chèvres, sans une ligne « Historique » qui ferait doublon avec le titre.
 */
/** Le titre de l'écran terrain d'une zone. */
export const titreDuTerrain = (zone: ZoneTerrain): string => TEXTES.accueil.ferme.terrain.titres[zone];

/** Les grands boutons d'une zone, dans l'ordre où on s'en sert. Un nombre à zéro ne s'affiche pas. */
export function tuilesDuTerrain(zone: ZoneTerrain, c: ComptesTerrain): TuileTerrain[] {
  const avec = (nombre: number | undefined, alerte = false): Pick<TuileTerrain, 'nombre' | 'alerte'> =>
    nombre ? { nombre, alerte } : {};
  switch (zone) {
    case 'troupeau':
      // Comme sur la maquette : les six tuiles du troupeau, puis les listes « Gestion » (réglages du cheptel, bilan) et « Historique », sans chiffre.
      return [
        { cle: 'scanner', titre: T.scanner, icone: 'scan', route: ROUTES.CHEPTEL_LISTE },
        { cle: 'naissance', titre: T.naissance, icone: 'heart', route: ROUTES.CHEPTEL_NAISSANCES, ...avec(c.naissances) },
        // La tuile des soins porte l'aliment par animal et par jour, en ligne sous le titre.
        // Le répertoire des naissances : une tuile large, sous Naissance (les mères des six derniers mois, par numéro de boucle).
        { cle: 'repertoire', titre: 'Répertoire des naissances', icone: 'list-outline', route: ROUTES.FERME_REPERTOIRE_NAISSANCES, large: true, simpleSeulement: true },
        {
          cle: 'traitement',
          titre: T.traitement,
          icone: 'medkit',
          // Pas d'adresse : la tuile déroule, en bas de la page, les menus de la Santé (comme Gestion).
          route: '',
          ...avec(c.delais, true),
          ...(c.grammesParAnimalParJour !== undefined
            ? { detail: `Aliment par animal et par jour : ${Math.round(c.grammesParAnimalParJour).toLocaleString('fr-FR')} g` }
            : {}),
        },
        // Décès : d'abord les sorties et morts ; un « + » flottant y déclare un nouveau décès.
        { cle: 'deces', titre: T.deces, icone: 'exit-outline', route: ROUTES.CHEPTEL_HISTORIQUE },
        // Le cheptel montre le nombre d'animaux.
        { cle: 'cheptel', titre: T.cheptel, icone: 'list', route: ROUTES.CHEPTEL_LISTE, ...avec(c.animaux) },
        // « Gestion » : la dernière tuile. Un appui déroule, en bas de la page, ses menus (réglages, bilan, lots, lait). Les ventes de vivants sans
        // document de circulation se signalent ici.
        { cle: 'gestion', titre: 'Gestion', icone: 'settings-outline', route: '', ...avec(c.ventesSansDocument, true) },
        { cle: 'reglagesCheptel', titre: 'Réglages du cheptel', icone: 'settings-outline', route: ROUTES.CHEPTEL_REGLAGES, ligne: true, groupe: 'Gestion' },
        { cle: 'bilanAnnuel', titre: 'Bilan annuel', icone: 'stats-chart-outline', route: ROUTES.CHEPTEL_BILAN, ligne: true, groupe: 'Gestion' },
        { cle: 'lotsAnimaux', titre: 'Lots d’animaux', icone: 'layers-outline', route: ROUTES.CHEPTEL_LOTS, ligne: true, groupe: 'Gestion' },
        { cle: 'laitParAnimal', titre: 'Lait par animal', icone: 'water-outline', route: ROUTES.PRODUCTION_LAIT, ligne: true, groupe: 'Gestion' },
      ];
    case 'atelier':
      // Comme sur la maquette : le lait, fabriquer (une page avec les produits), scanner un lot, les étiquettes, vendre, le stock.
      return [
        { cle: 'lait', titre: T.lait, icone: 'water', route: ROUTES.LAIT_DU_JOUR },
        { cle: 'fabriquer', titre: T.fabriquer, icone: 'restaurant', iconeMci: 'silverware-fork-knife', route: ROUTES.terrain('fabriquer') },
        // Scanner un lot (son numéro, puis sa fabrication, son contrôle, sa vente).
        { cle: 'scanLot', titre: T.scanLot, icone: 'qr-code', route: ROUTES.PRODUCTION_SCAN_LOT_SIMPLE },
        { cle: 'stock', titre: T.stock, icone: 'cube', route: `${ROUTES.FERME_ATELIER_STOCKS}?vue=atelier`, ...(c.stockNegatif ? { alerte: true } : {}) },
        { cle: 'recettes', titre: 'Recettes', icone: 'book', route: ROUTES.PRODUCTION_RECETTES },
        // Les lots : une tuile qui déroule, en bas de la page, les lots par produit (et les étiquettes).
        { cle: 'lots', titre: 'Lots', icone: 'cube', route: '' },
        { cle: 'lotsFromage', titre: 'Fromages', icone: 'restaurant-outline', route: ROUTES.productionLotsSimple(PRODUIT_A_LOTS.FROMAGE), ligne: true, groupe: 'Lots' },
        { cle: 'lotsViande', titre: 'Viande', icone: 'restaurant-outline', route: ROUTES.productionLotsViandeSimple('avendre'), ligne: true, groupe: 'Lots' },
        { cle: 'lotsCharcuterie', titre: 'Boucherie et charcuterie', icone: 'restaurant-outline', route: ROUTES.productionLotsSimple(PRODUIT_A_LOTS.CHARCUTERIE), ligne: true, groupe: 'Lots' },
        { cle: 'lotsPlat', titre: 'Plats préparés', icone: 'restaurant-outline', route: ROUTES.productionLotsSimple(PRODUIT_A_LOTS.PLAT), ligne: true, groupe: 'Lots' },
        { cle: 'lotsSavon', titre: 'Savons', icone: 'restaurant-outline', route: ROUTES.productionLotsSimple(PRODUIT_A_LOTS.SAVON), ligne: true, groupe: 'Lots' },
      ];
    case 'fabriquer':
      // Les quatre produits, chacun avec son flux en très grands boutons.
      return [
        { cle: 'fromage', titre: T.fromage, icone: 'restaurant', iconeMci: 'cheese', route: ROUTES.productionFabricationSimple(PRODUIT_A_LOTS.FROMAGE) },
        { cle: 'charcuterie', titre: T.charcuterie, icone: 'restaurant', iconeMci: 'knife', route: ROUTES.productionFabricationSimple(PRODUIT_A_LOTS.CHARCUTERIE) },
        { cle: 'plat', titre: T.plat, icone: 'restaurant', iconeMci: 'pot-steam', route: ROUTES.productionFabricationSimple(PRODUIT_A_LOTS.PLAT) },
        { cle: 'savon', titre: T.savon, icone: 'restaurant', iconeMci: 'hand-wash', route: ROUTES.productionFabricationSimple(PRODUIT_A_LOTS.SAVON) },
      ];
    case 'accueil':
      return [
        { cle: 'nouvelleVisite', titre: T.nouvelleVisite, icone: 'add-circle', route: ROUTES.COMMERCIAL_VISITE_SIMPLE },
        { cle: 'visites', titre: T.visites, icone: 'trail-sign', route: ROUTES.COMMERCIAL_VISITES_SIMPLE, ...avec(c.visitesAVenir) },
        { cle: 'formules', titre: T.formules, icone: 'restaurant', route: ROUTES.COMMERCIAL_FORMULES_SIMPLE },
        { cle: 'accueilPublic', titre: T.accueilPublic, icone: 'people-circle', route: ROUTES.COMMERCIAL_ACCUEIL_PUBLIC_SIMPLE },
      ];
  }
}
