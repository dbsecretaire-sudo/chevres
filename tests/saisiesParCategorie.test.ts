import { describe, expect, it } from 'vitest';
import {
  categorieDeLaZone,
  estFicheModifiee,
  libelleZone,
  resumerSaisie,
} from '@/features/administration/services/resumeSaisie';

describe('saisies à valider : rubriques cheptel, commandes, autres', () => {
  it('range chaque zone dans sa rubrique', () => {
    expect(categorieDeLaZone('troupeau:v1:data:cheptel:2026')).toBe('cheptel');
    expect(categorieDeLaZone('troupeau:v1:commercial')).toBe('commandes');
    expect(categorieDeLaZone('troupeau:v1:clients')).toBe('commandes');
    expect(categorieDeLaZone('troupeau:v1:stock')).toBe('autres');
  });

  it('nomme les zones de commande et de clients', () => {
    expect(libelleZone('troupeau:v1:commercial')).toBe('Commandes');
    expect(libelleZone('troupeau:v1:clients')).toBe('Clients');
    expect(libelleZone('troupeau:v1:data:cheptel:2026')).toBe('Cheptel 2026');
  });

  it("l'archive commerciale se lit par ses commandes, pas comme une fiche", () => {
    const actuel = { commandes: [{ id: 'c1', client: 'Dupont', statut: 'a_preparer', lignes: [] }], tarifs: {} };
    const nouveau = {
      commandes: [
        { id: 'c1', client: 'Dupont', statut: 'a_preparer', lignes: [] },
        { id: 'c2', client: 'Martin', statut: 'a_preparer', lignes: [] },
      ],
      tarifs: {},
    };
    expect(estFicheModifiee('troupeau:v1:commercial', actuel, nouveau)).toBe(false);
    expect(resumerSaisie('troupeau:v1:commercial', actuel, nouveau)).toEqual(['1 élément ajouté']);
  });
});
