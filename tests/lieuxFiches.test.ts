import { describe, expect, it } from 'vitest';
import { parentDeLaPage } from '@/features/accueil/navigation/parentDeLaPage';
import { pageParente } from '@/bureau/retour';
import { ROUTES } from '@/shared/constants/routes';

describe('les lieux de la ferme : adresse de la page et des fiches', () => {
  it('la page d’un lieu a son adresse, et la fiche d’un contact ouverte depuis lui garde celle du lieu', () => {
    expect(ROUTES.lieu('abattoir')).toBe('/ferme/atelier/lieu/abattoir');
    expect(ROUTES.detailDuLieu('/ferme/atelier/lieu', 'abattoir', 'contact', '12')).toBe('/ferme/atelier/lieu/abattoir/contact/12');
    expect(ROUTES.detailDuLieu('/ferme/atelier/lieu', 'tourisme', 'dossier', 'c1', 'd2')).toBe('/ferme/atelier/lieu/tourisme/dossier/c1/d2');
    expect(ROUTES.ficheChevreDuLieu('a1')).toBe('/ferme/atelier/lieu/animaux/a1');
  });

  it('l’accueil garde ses propres lieux (les aliments)', () => {
    expect(ROUTES.ACCUEIL_LIEU_ALIMENTS).toBe('/accueil/lieu/aliments');
    expect(ROUTES.baseDuLieu('/accueil/lieu/aliments')).toBe('/accueil/lieu');
    expect(ROUTES.baseDuLieu('/ferme/atelier/lieu/abattoir')).toBe('/ferme/atelier/lieu');
  });

  it('le Précédent d’une fiche ouverte depuis un lieu revient à la page de ce lieu', () => {
    expect(parentDeLaPage('/ferme/atelier/lieu/abattoir/contact/12')).toBe('/ferme/atelier/lieu/abattoir');
    expect(parentDeLaPage('/ferme/atelier/lieu/tourisme/dossier/c1/d2')).toBe('/ferme/atelier/lieu/tourisme');
    expect(parentDeLaPage('/accueil/lieu/aliments/contact/3')).toBe('/accueil/lieu/aliments');
    expect(parentDeLaPage('/ferme/atelier/lieu/animaux/a1')).toBe('/ferme/atelier/lieu/animaux');
  });

  it('le Précédent d’une page de lieu revient à sa rubrique ou à l’accueil', () => {
    expect(parentDeLaPage('/ferme/atelier/lieu/animaux')).toBe('/ferme');
    expect(parentDeLaPage('/ferme/atelier/lieu/aliments')).toBe('/');
    expect(parentDeLaPage('/accueil/lieu/aliments')).toBe('/');
    expect(parentDeLaPage('/ferme/atelier/lieu/abattoir')).toBe('/ferme/atelier');
  });

  it('sur Windows, la flèche d’une fiche de lieu revient à la page du lieu, et l’assurance à Argent', () => {
    expect(pageParente('/ferme/atelier/lieu/abattoir/facture/9')).toBe('/ferme/atelier/lieu/abattoir');
    expect(pageParente('/ferme/atelier/lieu/animaux/a1')).toBe('/ferme/atelier/lieu/animaux');
    expect(pageParente('/ferme/atelier/lieu/assurance')).toBe(ROUTES.rubrique('argent'));
  });
});
