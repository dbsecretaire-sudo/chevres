import { describe, expect, it } from 'vitest';
import { estLigneAuKilo, manquePourPayer } from '@/features/commercial/services/commandes';
import type { Commande, LigneCommande } from '@/features/commercial/types';
import { STATUT_COMMANDE } from '@/shared/constants/commercial';

const ligne = (extra: Partial<LigneCommande>): LigneCommande => ({
  id: 'l1',
  article: 'viande:chevres_jeune',
  libelle: 'Cabris',
  quantite: 2,
  prixUnitaire: 10,
  ...extra,
});

const commande = (lignes: LigneCommande[]): Commande => ({
  id: 'c1',
  numero: 'C-1',
  client: 'Dupont',
  date: '2026-12-01',
  statut: STATUT_COMMANDE.PREPAREE,
  lignes,
});

describe('commande payée : poids et animaux obligatoires pour une ligne au kilo', () => {
  it('reconnaît une viande au kilo, pas un fromage', () => {
    expect(estLigneAuKilo('viande:chevres_jeune')).toBe(true);
    expect(estLigneAuKilo('fromage:frais')).toBe(false);
  });

  it('bloque le paiement sans poids, et le dit', () => {
    const c = commande([ligne({ quantite: 0, animalIds: ['a1', 'a2'] })]);
    expect(manquePourPayer(c)).toBe('Il manque le poids de « Cabris ».');
  });

  it('bloque le paiement sans animaux choisis, et le dit (le poids est là)', () => {
    const c = commande([ligne({ quantite: 12, animalIds: [] })]);
    expect(manquePourPayer(c)).toContain('Il manque les animaux de « Cabris »');
  });

  it('laisse passer une commande avec son poids et ses animaux', () => {
    const c = commande([ligne({ quantite: 12, animalIds: ['a1', 'a2'] })]);
    expect(manquePourPayer(c)).toBeUndefined();
  });

  it('ne demande rien à un fromage', () => {
    const c = commande([{ ...ligne({}), id: 'f1', article: 'fromage:frais', libelle: 'Fromage frais', quantite: 3 }]);
    expect(manquePourPayer(c)).toBeUndefined();
  });
});
