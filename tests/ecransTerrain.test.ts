import { describe, expect, it } from 'vitest';
import { titreDuTerrain, tuilesDuTerrain, ZONES_TERRAIN, type ComptesTerrain } from '@/features/accueil/terrain/ecransTerrain';
import { ROUTES } from '@/shared/constants/routes';

const comptes = (surcharge: Partial<ComptesTerrain> = {}): ComptesTerrain => ({
  animaux: 236,
  naissances: 18,
  delais: 0,
  ventesSansDocument: 0,
  lotsAFacturer: 0,
  viandeAFacturer: 0,
  viandeAVendre: 0,
  lotsARappeler: 0,
  stockNegatif: false,
  visitesAVenir: 0,
  ...surcharge,
});

describe('écrans terrain des zones de l’accueil', () => {
  it('chaque zone a son titre et au moins un bouton ; les contacts sont dans les rubriques du menu, plus sur les écrans terrain', () => {
    for (const zone of ZONES_TERRAIN) {
      expect(titreDuTerrain(zone)).not.toBe('');
      const tuiles = tuilesDuTerrain(zone, comptes());
      expect(tuiles.length).toBeGreaterThan(0);
      expect(tuiles.find((t) => t.cle === 'contacts')).toBeUndefined();
    }
  });

  it('les boutons sont tous distincts et ont une adresse', () => {
    for (const zone of ZONES_TERRAIN) {
      const tuiles = tuilesDuTerrain(zone, comptes());
      expect(new Set(tuiles.map((t) => t.cle)).size).toBe(tuiles.length);
      // « Gestion » déroule ses menus sur place : sa tuile n'a pas d'adresse.
      expect(tuiles.every((t) => ['gestion', 'traitement', 'lots'].includes(t.cle) || t.route.startsWith('/'))).toBe(true);
    }
  });

  it('le troupeau montre ses tuiles dans l’ordre (le répertoire des naissances, du mode simple, après la naissance) ; le cheptel donne le nombre d’animaux, et le délai d’attente se signale en rouge', () => {
    const propre = tuilesDuTerrain('troupeau', comptes());
    // Les tuiles du troupeau, puis « Gestion » (la dernière tuile), puis ses menus (réglages, bilan, lots, lait).
    expect(propre.slice(0, 7).map((t) => t.cle)).toEqual(['scanner', 'naissance', 'repertoire', 'traitement', 'deces', 'cheptel', 'gestion']);
    expect(propre.slice(0, 7).some((t) => t.ligne)).toBe(false);
    expect(propre.find((t) => t.cle === 'repertoire')).toMatchObject({ simpleSeulement: true });
    expect(propre.slice(7, 9).map((t) => t.titre)).toEqual(['Réglages du cheptel', 'Bilan annuel']);
    expect(propre.slice(7).every((t) => t.ligne)).toBe(true);
    expect(propre[7]).toMatchObject({ route: ROUTES.CHEPTEL_REGLAGES });
    expect(propre[8]).toMatchObject({ route: ROUTES.CHEPTEL_BILAN });
    expect(propre.find((t) => t.cle === 'cheptel')).toMatchObject({ nombre: 236, alerte: false });
    expect(propre.find((t) => t.cle === 'traitement')?.nombre).toBeUndefined();
    const alertes = tuilesDuTerrain('troupeau', comptes({ delais: 3 }));
    expect(alertes.find((t) => t.cle === 'traitement')).toMatchObject({ nombre: 3, alerte: true });
  });

  it('le mouvement n’est plus une tuile ; la tuile Gestion signale les ventes vivantes sans document en rouge', () => {
    const tuiles = tuilesDuTerrain('troupeau', comptes());
    expect(tuiles.some((t) => t.cle === 'mouvement')).toBe(false);
    expect(tuiles.find((t) => t.cle === 'gestion')).toMatchObject({ titre: 'Gestion' });
    expect(tuilesDuTerrain('troupeau', comptes({ ventesSansDocument: 2 })).find((t) => t.cle === 'gestion')).toMatchObject({ nombre: 2, alerte: true });
  });

  it('Gestion regroupe les réglages du cheptel, le bilan et les lots ; le lait par animal est dans Soin / traitement (Statistiques) ; l’historique n’a plus de groupe, ni de doublon avec les tuiles', () => {
    const tuiles = tuilesDuTerrain('troupeau', comptes());
    expect(tuiles.filter((t) => t.groupe === 'Gestion').map((t) => t.titre)).toEqual([
      'Réglages du cheptel',
      'Bilan annuel',
      'Lots d’animaux',
    ]);
    expect(tuiles.some((t) => t.groupe === 'Historique')).toBe(false);
    expect(tuiles.some((t) => t.titre === 'Naissances' || t.titre === 'Sorties et morts' || t.titre === 'Stock')).toBe(false);
  });

  it('l’atelier est celui de la fabrication : six tuiles (fabriquer, scanner un lot, lait, stock, recettes, lots), et des menus dessous ; un stock négatif se signale', () => {
    const tuiles = tuilesDuTerrain('atelier', comptes({ viandeAFacturer: 4, stockNegatif: true, lotsARappeler: 1 }));
    const tuilesPrincipales = tuiles.filter((t) => !t.ligne).map((t) => t.cle);
    expect(tuilesPrincipales.sort()).toEqual(['fabriquer', 'lait', 'lots', 'recettes', 'scanLot', 'stock']);
    // La vente, la viande et la réglementation ne sont plus à l'atelier : elles sont au Commerce et dans Documents.
    expect(tuiles.some((t) => t.cle === 'ventes' || t.cle === 'viandeAtelier' || t.cle === 'cadreAtelier')).toBe(false);
    expect(tuiles.find((t) => t.cle === 'stock')?.alerte).toBe(true);
    // La tuile Lots déroule les menus par produit : fromages, viande, charcuterie, plats et savons (les étiquettes sont dans Documents).
    expect(tuiles.filter((t) => t.ligne && t.groupe === 'Lots').map((t) => t.cle)).toEqual([
      'lotsFromage',
      'lotsViande',
      'lotsCharcuterie',
      'lotsPlat',
      'lotsSavon',
    ]);
    // L'argent, les bilans et les partenaires ne sont plus dans l'atelier : ils sont dans la Comptabilité et les Contacts.
    expect(tuiles.filter((t) => t.ligne && ['Argent', 'Bilans', 'Partenaires'].includes(t.groupe ?? '')).length).toBe(0);
    // Le contact n'est pas sur l'atelier.
    expect(tuiles.some((t) => t.cle === 'contacts')).toBe(false);
    // « Fabriquer » ouvre sa propre page, et c'est là que les quatre fabrications ouvrent la page de leur produit.
    expect(tuiles.find((t) => t.cle === 'fabriquer')?.route).toBe(ROUTES.terrain('fabriquer'));
    const fabriquer = tuilesDuTerrain('fabriquer', comptes());
    expect(fabriquer.map((t) => t.cle)).toEqual(['fromage', 'charcuterie', 'plat', 'savon']);
    expect(fabriquer.every((t) => t.route.startsWith('/ferme/atelier/fabrication'))).toBe(true);
  });

  it('l’accueil du public propose la nouvelle visite d’abord, et le nombre de visites à venir', () => {
    const tuiles = tuilesDuTerrain('accueil', comptes({ visitesAVenir: 5 }));
    expect(tuiles[0]).toMatchObject({ cle: 'nouvelleVisite', route: ROUTES.COMMERCIAL_VISITE_SIMPLE });
    expect(tuiles.find((t) => t.cle === 'visites')?.nombre).toBe(5);
  });

  it('l’adresse d’une zone ouvre l’écran terrain de cette zone', () => {
    expect(ROUTES.terrain('atelier')).toBe('/ferme/atelier/terrain?zone=atelier');
  });
});
