import { describe, expect, it } from 'vitest';
import { alertesMiseBas, ilYAMois, misesBasRecentes } from '@/features/administration/services/miseBasRecente';

describe('ilYAMois', () => {
  it('recule de six mois le même jour', () => {
    expect(ilYAMois('2026-12-01', 6)).toBe('2026-06-01');
  });

  it('prend le dernier jour du mois quand le jour n’existe pas', () => {
    // 31 août moins six mois : fin de février (2027 n’est pas bissextile).
    expect(ilYAMois('2027-08-31', 6)).toBe('2027-02-28');
  });
});

describe('misesBasRecentes', () => {
  const enregistrement = '2026-12-01 08:30:22.840';

  it('garde une mise bas de moins de six mois', () => {
    expect(misesBasRecentes(['2026-11-30'], enregistrement)).toEqual(['2026-11-30']);
  });

  it('garde la mise bas exactement six mois avant', () => {
    expect(misesBasRecentes(['2026-06-01'], enregistrement)).toEqual(['2026-06-01']);
  });

  it('écarte une mise bas plus ancienne que six mois', () => {
    expect(misesBasRecentes(['2026-05-31'], enregistrement)).toEqual([]);
  });

  it('écarte une mise bas postérieure à l’enregistrement', () => {
    expect(misesBasRecentes(['2026-12-02'], enregistrement)).toEqual([]);
  });

  it('dédoublonne et trie les dates', () => {
    expect(misesBasRecentes(['2026-11-30', '2026-10-05', '2026-11-30'], enregistrement)).toEqual([
      '2026-10-05',
      '2026-11-30',
    ]);
  });
});

describe('alertesMiseBas', () => {
  const enregistrement = '2026-12-01 08:30:22.840';
  const misesBas = { '40035': ['2026-11-30'], '40001': ['2025-01-10'] };

  it('alerte pour une nouvelle naissance dont la mère a mis bas récemment', () => {
    const contenu = [{ id: 'n1', mereNumeroBoucle: '40035', dateNaissance: '2026-12-01' }];
    expect(alertesMiseBas(null, contenu, enregistrement, misesBas)).toEqual([
      'Cette chèvre (n° 40035) a déjà mis bas le 30/11/2026',
    ]);
  });

  it('alerte aussi pour une fiche seule (une naissance saisie ainsi)', () => {
    const fiche = { id: 'n3', mereNumeroBoucle: '40035', dateNaissance: '2026-12-01', sexe: 'M' };
    expect(alertesMiseBas(null, fiche, enregistrement, misesBas)).toEqual([
      'Cette chèvre (n° 40035) a déjà mis bas le 30/11/2026',
    ]);
  });

  it('n’alerte pas quand la mère a mis bas il y a plus de six mois', () => {
    const contenu = [{ id: 'n2', mereNumeroBoucle: '40001', dateNaissance: '2026-12-01' }];
    expect(alertesMiseBas(null, contenu, enregistrement, misesBas)).toEqual([]);
  });

  it('ignore les éléments qui existent déjà sur le serveur', () => {
    const actuel = [{ id: 'n1' }];
    const contenu = [{ id: 'n1', mereNumeroBoucle: '40035' }];
    expect(alertesMiseBas(actuel, contenu, enregistrement, misesBas)).toEqual([]);
  });

  it('ne fait rien pour une fiche qui n’est pas une liste', () => {
    expect(alertesMiseBas(null, { nom: 'x' }, enregistrement, misesBas)).toEqual([]);
  });
});
