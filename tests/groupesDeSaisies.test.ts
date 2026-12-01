import { describe, expect, it } from 'vitest';
import { regrouperSaisies, saisieDuGroupe } from '@/features/administration/services/groupesDeSaisies';
import { lignesDeNaissance } from '@/features/administration/services/naissanceSaisie';

const naissance = (id: number, sexe: string, auteur = 'delphine', cree = '2026-11-13 10:22:05') => ({
  id,
  zone: 'cheptel',
  auteur,
  cree_le: cree,
  actuel: null,
  contenu: { id: `n${id}`, mereNumeroBoucle: '30005', dateNaissance: '2026-11-13', sexe },
});

describe('regrouperSaisies', () => {
  it('réunit les jumeaux saisis ensemble en un seul envoi', () => {
    const groupes = regrouperSaisies([naissance(1, 'M'), naissance(2, 'F')]);
    expect(groupes).toHaveLength(1);
    expect(groupes[0].map((s) => s.id)).toEqual([1, 2]);
  });

  it('réunit deux saisies à cheval sur une minute (59 et 00), à moins de deux minutes', () => {
    const groupes = regrouperSaisies([
      naissance(1, 'M', 'delphine', '2026-11-13 10:59:30'),
      naissance(2, 'F', 'delphine', '2026-11-13 11:01:00'),
    ]);
    expect(groupes).toHaveLength(1);
  });

  it('sépare deux saisies de la même mère à plus de deux minutes d’écart', () => {
    const groupes = regrouperSaisies([
      naissance(1, 'M', 'delphine', '2026-11-13 10:59:30'),
      naissance(2, 'F', 'delphine', '2026-11-13 11:03:00'),
    ]);
    expect(groupes).toHaveLength(2);
  });

  it('sépare deux envois de la même mère à des minutes différentes', () => {
    const groupes = regrouperSaisies([naissance(1, 'M'), naissance(2, 'F', 'delphine', '2026-11-13 11:00:00')]);
    expect(groupes).toHaveLength(2);
  });

  it('sépare deux envois de deux auteurs différents', () => {
    const groupes = regrouperSaisies([naissance(1, 'M', 'delphine'), naissance(2, 'F', 'joriolacci')]);
    expect(groupes).toHaveLength(2);
  });

  it('garde seule une saisie qui n’est pas une naissance', () => {
    const autre = { id: 9, zone: 'cheptel', auteur: 'delphine', cree_le: '2026-11-13 10:22:05', actuel: { id: 'x' }, contenu: { id: 'x', nom: 'modif' } };
    expect(regrouperSaisies([naissance(1, 'M'), autre])).toHaveLength(2);
  });
});

describe('saisieDuGroupe', () => {
  it('additionne les sexes des jumeaux d’un même envoi', () => {
    const envoi = saisieDuGroupe([naissance(1, 'M'), naissance(2, 'F')]);
    expect(lignesDeNaissance(envoi.actuel, envoi.contenu)?.[2]).toEqual({ libelle: 'Sexe', valeur: '1 Mâle / 1 Femelle' });
  });

  it('rend une saisie seule telle quelle', () => {
    const seule = naissance(1, 'M');
    expect(saisieDuGroupe([seule])).toBe(seule);
  });
});
