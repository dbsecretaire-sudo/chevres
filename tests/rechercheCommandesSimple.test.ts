import { describe, expect, it } from 'vitest';
import { correspondALaRecherche } from '@/features/berger/services/rechercheCommandes';
import type { Commande } from '@/features/commercial/types';
import type { Chevre } from '@/features/cheptel/types';

/** Le cabri au kilo : l'article de la viande de chèvre « jeune » (ses cabris). */
const ARTICLE_CABRIS = 'viande:chevres_jeune';

const animaux = new Map<string, Chevre>([
  ['a1', { id: 'a1', mereNumeroBoucle: '00467' } as Chevre],
  ['a2', { id: 'a2', mereNumeroBoucle: '00512' } as Chevre],
]);

const alain: Commande = {
  id: 'c1',
  numero: 'C-2026-010',
  client: 'Alain Angeli Boulanger',
  date: '2026-12-01',
  livraisonPrevue: '2027-01-10',
  statut: 'a_preparer',
  lignes: [
    { id: 'l1', article: ARTICLE_CABRIS, libelle: 'Cabris', quantite: 16, prixUnitaire: 10, nombre: 2, animalIds: ['a1', 'a2'] },
  ],
} as unknown as Commande;

describe('recherche dans les commandes du mode simple', () => {
  it('une recherche vide garde tout', () => {
    expect(correspondALaRecherche(alain, '   ', animaux)).toBe(true);
  });

  it('trouve le client, sans tenir compte de la casse ni des accents', () => {
    expect(correspondALaRecherche(alain, 'alain', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, 'BOULANGER', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, 'xavier', animaux)).toBe(false);
  });

  it('trouve le numéro de commande', () => {
    expect(correspondALaRecherche(alain, 'C-2026-010', animaux)).toBe(true);
  });

  it('trouve la date de livraison, tapée en jour/mois ou en entier', () => {
    expect(correspondALaRecherche(alain, '10/01/2027', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, '10/01', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, '2027-01-10', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, '11/01', animaux)).toBe(false);
  });

  it('trouve le poids, et le nombre de cabris commandés', () => {
    expect(correspondALaRecherche(alain, '16', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, '2 cabris', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, 'cabris', animaux)).toBe(true);
  });

  it('trouve le numéro de boucle de la mère des cabris commandés', () => {
    expect(correspondALaRecherche(alain, '00467', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, '00512', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, '99999', animaux)).toBe(false);
  });

  it('plusieurs mots doivent tous se trouver, même venant de champs différents', () => {
    expect(correspondALaRecherche(alain, 'alain 16', animaux)).toBe(true);
    expect(correspondALaRecherche(alain, 'alain xavier', animaux)).toBe(false);
  });
});
