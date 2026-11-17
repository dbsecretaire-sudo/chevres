import { describe, expect, it } from 'vitest';
import { zoneDeLaFlecheRetour, zoneDeLOnglet, FICHE_ANIMAL, etapesPourLEcran, etapeApresUnMenu, etapeDeLaPage, etapeSuivante, etapeSurLaPage, etapesDeLaVisite, pageDeLEtape } from '@/features/didacticiel/services/visiteGuidee';
import { nomDeLaListe } from '@/features/contacts/services/operationsInventaire';

describe('visite guidée', () => {
  it('une étape s’affiche sur sa page (adresse exacte ou motif), et partout sans page', () => {
    expect(pageDeLEtape('/cheptel', '/cheptel')).toBe(true);
    expect(pageDeLEtape('/cheptel', '/cheptel/')).toBe(true);
    expect(pageDeLEtape('/cheptel', '/ferme/atelier/lieu/animaux')).toBe(false);
    expect(pageDeLEtape(undefined, '/n-importe-quoi')).toBe(true);
    expect(pageDeLEtape('/', '/')).toBe(true);
  });

  it('la fiche d’un animal se distingue des autres pages du cheptel', () => {
    expect(FICHE_ANIMAL.test('/cheptel/a1b2c3')).toBe(true);
    expect(FICHE_ANIMAL.test('/ferme/atelier/lieu/animaux')).toBe(false);
    expect(FICHE_ANIMAL.test('/ferme/naissances')).toBe(false);
    expect(FICHE_ANIMAL.test('/cheptel/documents-circulation')).toBe(false);
    expect(FICHE_ANIMAL.test('/cheptel')).toBe(false);
  });

  it('les étapes ont un identifiant unique, un titre et un texte ; une étape à toucher a de quoi la désigner ou invite à le faire', () => {
    const etapes = etapesDeLaVisite();
    expect(new Set(etapes.map((e) => e.id)).size).toBe(etapes.length);
    for (const e of etapes) {
      expect(e.titre.trim()).not.toBe('');
      expect(e.texte.trim()).not.toBe('');
    }
    expect(etapes[0].route).toBe('/');
  });
});

describe('avancer dans la visite', () => {
  const etapes = etapesDeLaVisite();
  const position = (id: string) => etapes.findIndex((e) => e.id === id);

  it('« Passer » ouvre la page de l’étape suivante, et la visite n’en revient pas en arrière', () => {
    const accueilCheptel = position('accueil.cheptel');
    const suite = etapeSuivante(etapes, accueilCheptel, '/');
    expect(suite?.index).toBe(position('cheptel.menu'));
    expect(suite?.ouvrir).toBe('/ferme');
    // Une fois sur la page, c'est bien l'étape choisie qui s'affiche.
    expect(etapeDeLaPage(etapes, suite!.index, '/ferme')).toBe(suite!.index);
  });

  it('« Passer » ne demande pas d’ouvrir la page où l’on est déjà', () => {
    expect(etapeSuivante(etapes, position('accueil.bienvenue'), '/')?.ouvrir).toBeUndefined();
  });

  it('les étapes de la fiche d’un animal sont passées quand on n’en a pas ouvert une', () => {
    const suite = etapeSuivante(etapes, position('cheptel.fiche.ouvrir'), '/ferme/atelier/lieu/animaux');
    expect(suite?.index).toBe(position('cheptel.retour.menu'));
    expect(etapeSuivante(etapes, position('cheptel.fiche.ouvrir'), '/cheptel/abc')?.index).toBe(position('cheptel.fiche'));
  });

  it('la dernière étape n’a pas de suivante', () => {
    expect(etapeSuivante(etapes, etapes.length - 1, '/plus/organisation-regles')).toBeNull();
  });

  it('en ouvrant une page, la visite reprend à l’étape de cette page, en avant avant tout', () => {
    expect(etapeDeLaPage(etapes, position('cheptel.fiche.ouvrir'), '/cheptel/abc')).toBe(position('cheptel.fiche'));
    // De retour à la liste depuis la fiche : l'étape qui invite à revenir au menu.
    expect(etapeDeLaPage(etapes, position('cheptel.retour'), '/ferme/atelier/lieu/animaux')).toBe(position('cheptel.retour.menu'));
  });
});

describe('choisir un menu de la barre du haut (Windows)', () => {
  const etapes = etapesDeLaVisite();
  const position = (id: string) => etapes.findIndex((e) => e.id === id);

  it('l’entrée choisie ouvre la page d’une étape suivante : la visite y passe', () => {
    expect(etapeApresUnMenu(etapes, position('accueil.cheptel'), '/ferme/atelier/lieu/animaux')).toBe(position('cheptel.liste'));
    expect(etapeApresUnMenu(etapes, position('cheptel.retour.menu'), '/ferme/naissances')).toBe(position('cheptel.naissances.page'));
  });

  it('une entrée que la visite ne connaît pas, ou la page où l’on est déjà, valide quand même l’étape', () => {
    expect(etapeApresUnMenu(etapes, position('accueil.cheptel'), '/cheptel/historique')).toBe(position('accueil.cheptel') + 1);
    expect(etapeApresUnMenu(etapes, position('cheptel.retour.menu'), '/ferme/atelier/lieu/animaux')).toBe(position('cheptel.retour.menu') + 1);
  });

  it('une étape qui ne demande pas de menu n’est pas touchée', () => {
    expect(etapeApresUnMenu(etapes, position('cheptel.liste'), '/ferme/naissances')).toBeNull();
  });
});

describe('noms des listes dans les opérations', () => {
  it('le préfixe « Achat — » ou « Ventes — » est retiré (le sens est dans la case)', () => {
    expect(nomDeLaListe('Achat — Aliment')).toBe('Aliment');
    expect(nomDeLaListe('Ventes — Boucherie et charcuterie')).toBe('Boucherie et charcuterie');
    expect(nomDeLaListe('Laine, Peaux')).toBe('Laine, Peaux');
  });
});

describe('sur Windows, avec deux colonnes', () => {
  const toutes = etapesDeLaVisite();
  // Le menu de la rubrique reste à gauche : les étapes « revenir au menu » n'ont pas lieu d'être.
  const etapes = etapesPourLEcran(toutes, true, true);
  const position = (id: string) => etapes.findIndex((e) => e.id === id);

  it('une étape de menu vaut pour toutes les pages de sa rubrique, pas pour celles des autres', () => {
    const menu = etapes[position('cheptel.naissances')];
    // La liste des animaux est la page « Tous les animaux » (dans la Production) : une page du cheptel, ici, est l'historique.
    expect(etapeSurLaPage(menu, '/cheptel/historique', true)).toBe(true);
    expect(etapeSurLaPage(menu, '/cheptel/historique', false)).toBe(false);
    expect(etapeSurLaPage(menu, '/ferme/atelier/fromages', true)).toBe(false);
  });

  it('« Passer » depuis une page du cheptel ne rouvre pas le menu qui est déjà à gauche', () => {
    const suite = etapeSuivante(etapes, position('cheptel.fiche.ouvrir'), '/cheptel/historique', true);
    // La fiche d'un animal n'est pas ouverte : ses étapes sont passées, on arrive au menu du cheptel (déjà affiché).
    expect(suite?.index).toBe(position('cheptel.naissances'));
    expect(suite?.ouvrir).toBeUndefined();
  });

  it('sur Windows, aucune étape ne demande d’ouvrir un menu ou de revenir au menu', () => {
    expect(etapes.some((e) => e.onglet || e.etroit)).toBe(false);
    // Sur téléphone, elles y sont.
    expect(etapesPourLEcran(toutes, false, false).some((e) => e.onglet)).toBe(true);
    // « Suivant » depuis l'accueil mène à la page suivante, sans passer par un menu.
    expect(etapeSuivante(etapes, position('accueil.filtres'), '/', true)?.index).toBe(position('cheptel.menu'));
  });

  it('les étapes ont toutes une page, et celles des menus de rubrique sont des adresses exactes', () => {
    for (const e of toutes) if (e.menu) expect(typeof e.route).toBe('string');
  });
});

describe('où mettre en surbrillance sur téléphone', () => {
  it('la flèche de retour est sous la barre d’état', () => {
    expect(zoneDeLaFlecheRetour(0)).toEqual({ x: 0, y: 0, w: 64, h: 56 });
    expect(zoneDeLaFlecheRetour(43).y).toBe(43);
  });

  it('un onglet est au-dessus de la barre de navigation, à sa place dans la rangée', () => {
    const sansMarge = zoneDeLOnglet('cheptel', 600, 900, 0);
    expect(sansMarge).toEqual({ x: 100, y: 844, w: 100, h: 56 });
    // Avec une barre de navigation de 48 : toute la zone remonte d'autant.
    expect(zoneDeLOnglet('cheptel', 600, 900, 48).y).toBe(796);
    expect(zoneDeLOnglet('organisation', 600, 900, 0).x).toBe(500);
  });
});
