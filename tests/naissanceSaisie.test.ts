import { describe, expect, it } from 'vitest';
import { lignesDeNaissance, naissanceDeLaSaisie } from '@/features/administration/services/naissanceSaisie';

const naissance = (id: string, sexe: string, extra: Record<string, unknown> = {}) => ({
  id,
  mereNumeroBoucle: '50106',
  dateNaissance: '2026-11-30',
  sexe,
  ...extra,
});

describe('naissanceDeLaSaisie', () => {
  it('lit la mère, la date et le sexe d’une naissance nouvelle', () => {
    expect(naissanceDeLaSaisie(null, [naissance('a', 'M')])).toEqual({
      mere: '50106',
      dates: ['2026-11-30'],
      males: 1,
      femelles: 0,
    });
  });

  it('compte les sexes des jumeaux', () => {
    const jumeaux = [naissance('a', 'M'), naissance('b', 'F')];
    expect(naissanceDeLaSaisie(null, jumeaux)).toMatchObject({ males: 1, femelles: 1 });
  });

  it('ignore les éléments déjà dans la fiche actuelle', () => {
    expect(naissanceDeLaSaisie([{ id: 'a' }], [naissance('a', 'M')])).toBeUndefined();
  });

  it('ignore un achat (qui a une date d’entrée)', () => {
    expect(naissanceDeLaSaisie(null, [naissance('a', 'M', { dateEntree: '2026-11-30' })])).toBeUndefined();
  });

  it('ne fait rien pour une fiche qui n’est pas une liste', () => {
    expect(naissanceDeLaSaisie(null, { nom: 'x' })).toBeUndefined();
  });
});

describe('naissance saisie comme une fiche seule', () => {
  const fiche = { id: 'f1', mereNumeroBoucle: '50106', dateNaissance: '2026-11-30', sexe: 'M', espece: 'chevres' };

  it('reconnaît une naissance nouvelle, fiche seule, sans fiche actuelle', () => {
    expect(naissanceDeLaSaisie(null, fiche)).toEqual({ mere: '50106', dates: ['2026-11-30'], males: 1, femelles: 0 });
  });

  it('ne reconnaît rien quand la fiche existe déjà sur le serveur', () => {
    expect(naissanceDeLaSaisie({ id: 'f1' }, fiche)).toBeUndefined();
  });
});

describe('lignesDeNaissance', () => {
  it('donne boucle de la mère, date et sexe', () => {
    expect(lignesDeNaissance(null, [naissance('a', 'M')])).toEqual([
      { libelle: 'Boucle de la mère', valeur: '50106' },
      { libelle: 'Date de naissance', valeur: '30/11/2026' },
      { libelle: 'Sexe', valeur: '1 Mâle' },
    ]);
  });

  it('écrit les jumeaux par sexe, les mâles d’abord', () => {
    const lignes = lignesDeNaissance(null, [naissance('a', 'M'), naissance('b', 'F'), naissance('c', 'M')]);
    expect(lignes?.[2]).toEqual({ libelle: 'Sexe', valeur: '2 Mâles / 1 Femelle' });
  });
});
