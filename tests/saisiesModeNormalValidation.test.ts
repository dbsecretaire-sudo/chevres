import { beforeEach, describe, expect, it } from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { definirModeSimple } from '@/shared/hooks/useModeSimple';
import { CLE_ATTENTE, ecrireDonnee, lireAttente } from '@/shared/storage/depot';
import { fusionnerModifications, type Modification } from '@/shared/storage/fiches';

const ZONE = 'troupeau:v1:test-saisies-mode-normal';

describe('saisies du mode normal : validées même pour un modérateur ou un administrateur', () => {
  beforeEach(async () => {
    // La zone garde sa valeur d'un test à l'autre : sans la vider, la première écriture de chaque test ne change rien.
    await AsyncStorage.removeItem(ZONE);
    await AsyncStorage.removeItem(CLE_ATTENTE);
    definirModeSimple(false);
  });

  it('une saisie faite en mode normal part en attente de validation', async () => {
    definirModeSimple(true);
    await ecrireDonnee(ZONE, [{ id: 'chevre-1', numeroBoucle: '00473' }]);
    const file = await lireAttente();
    expect(file).toContainEqual(expect.objectContaining({ zone: ZONE, identifiant: 'chevre-1', enAttente: true }));
  });

  it('une modification faite ensuite hors du mode normal sur la même fiche reste en attente', async () => {
    definirModeSimple(true);
    await ecrireDonnee(ZONE, [{ id: 'chevre-1', numeroBoucle: '00473' }]);
    definirModeSimple(false);
    await ecrireDonnee(ZONE, [{ id: 'chevre-1', numeroBoucle: '00474' }]);
    const file = await lireAttente();
    expect(file.filter((m) => m.identifiant === 'chevre-1')).toEqual([
      expect.objectContaining({ enAttente: true, contenu: expect.objectContaining({ numeroBoucle: '00474' }) }),
    ]);
  });

  it('la fusion garde le drapeau d’attente, même quand la modification la plus récente ne l’a pas', () => {
    const attente: Modification = { zone: ZONE, identifiant: 'a', contenu: { v: 1 }, enAttente: true };
    const directe: Modification = { zone: ZONE, identifiant: 'a', contenu: { v: 2 } };
    expect(fusionnerModifications([attente, directe])).toEqual([{ zone: ZONE, identifiant: 'a', contenu: { v: 2 }, enAttente: true }]);
  });

  it('une modification directe seule reste directe', () => {
    const directe: Modification = { zone: ZONE, identifiant: 'b', contenu: { v: 1 } };
    expect(fusionnerModifications([directe])).toEqual([directe]);
  });
});
