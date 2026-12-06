import { describe, expect, it } from 'vitest';
import { regrouperSaisies, saisieDuGroupe, type SaisieDuGroupe } from '@/features/administration/services/groupesDeSaisies';
import { detaillerSaisie } from '@/features/administration/services/resumeSaisie';

const saisie = (extra: Partial<SaisieDuGroupe> & { id: number; zone: string }): SaisieDuGroupe => ({
  auteur: 'berger@ferme',
  cree_le: '2026-12-06 10:00:00',
  actuel: { id: 'x' },
  contenu: { id: 'x', statut: 'vendue' },
  ...extra,
});

describe('le détail d’une commande modifiée montre ses lignes', () => {
  it('détaille le changement de quantité d’une ligne', () => {
    const avant = { commandes: [{ id: 'c1', client: 'Alain', lignes: [{ id: 'l1', libelle: 'Cabris', quantite: 2 }] }] };
    const apres = { commandes: [{ id: 'c1', client: 'Alain', lignes: [{ id: 'l1', libelle: 'Cabris', quantite: 16 }] }] };
    const blocs = detaillerSaisie(avant, apres, 'troupeau:v1:commercial');
    const titres = blocs.map((b) => b.titre);
    expect(titres.some((t) => t.startsWith('Lignes — Modifié : Cabris'))).toBe(true);
    const ligne = blocs.find((b) => b.titre.startsWith('Lignes — Modifié'));
    expect(ligne?.champs).toEqual([{ nom: 'Quantite', avant: '2', apres: '16' }]);
  });
});

describe('une commande finalisée : ses saisies forment une seule carte', () => {
  it('réunit les saisies d’un même groupe, même séparées dans la file', () => {
    const file = [
      saisie({ id: 1, zone: 'troupeau:v1:data:cheptel:2026', groupe: 'commande:c1' }),
      saisie({ id: 2, zone: 'troupeau:v1:data:cheptel:2026', groupe: 'commande:c1' }),
      saisie({ id: 3, zone: 'troupeau:v1:stock', groupe: 'commande:c1' }),
      saisie({ id: 4, zone: 'troupeau:v1:commercial', groupe: 'commande:c1' }),
      saisie({ id: 5, zone: 'troupeau:v1:data:cheptel:2026' }),
    ];
    const groupes = regrouperSaisies(file);
    expect(groupes.map((g) => g.map((s) => s.id))).toEqual([[1, 2, 3, 4], [5]]);
  });

  it('garde une carte par saisie sans groupe, et par groupe différent', () => {
    const file = [
      saisie({ id: 1, zone: 'troupeau:v1:commercial', groupe: 'commande:c1' }),
      saisie({ id: 2, zone: 'troupeau:v1:commercial', groupe: 'commande:c2' }),
    ];
    expect(regrouperSaisies(file).map((g) => g.length)).toEqual([1, 1]);
  });

  it('un changement de statut d’un animal vendu rejoint la commande, même posé sans groupe', () => {
    const file = [
      saisie({
        id: 1,
        zone: 'troupeau:v1:data:ventes:2027',
        groupe: 'commande:c1',
        actuel: null,
        contenu: { id: 'v1', animaux: 'a1;a2', categorie: 'viande' },
      }),
      saisie({ id: 2, zone: 'troupeau:v1:data:cheptel:2026', identifiant: 'a1' }),
      saisie({ id: 3, zone: 'troupeau:v1:data:cheptel:2026', identifiant: 'a9' }),
    ];
    expect(regrouperSaisies(file).map((g) => g.map((s) => s.id))).toEqual([[1, 2], [3]]);
  });

  it('la carte d’un groupe se lit par la commande, sans fiche unique', () => {
    const membres = [
      saisie({ id: 1, zone: 'troupeau:v1:data:cheptel:2026', groupe: 'commande:c1' }),
      saisie({ id: 4, zone: 'troupeau:v1:commercial', groupe: 'commande:c1' }),
    ];
    const carte = saisieDuGroupe(membres);
    expect(carte.zone).toBe('troupeau:v1:commercial');
    expect(carte.actuel).toBeNull();
    expect(carte.contenu).toBeNull();
  });
});
