import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it } from 'vitest';
import { CLE_ATTENTE, ecrireDonnee, lireAttente, lireAttenteLocale } from '@/shared/storage/depot';
import { envoyerLocal, recevoirLocal } from '@/features/sync/moteurLocal';
import { pousserLocal, tirerLocal } from '@/features/sync/serveurLocal';

const ZONE = 'troupeau:v1:animaux';

describe('la copie locale de l’appareil', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('une modification faite sur l’appareil part dans la copie, sans quitter la file du serveur', async () => {
    await ecrireDonnee(ZONE, [{ id: 'a', nom: 'Bichette' }]);
    expect(await lireAttenteLocale()).toHaveLength(1);

    const bilan = await envoyerLocal();
    expect(bilan.recu).toBe(1);
    expect(await lireAttenteLocale()).toEqual([]);
    // La file du serveur n'a pas bougé : la modification partira aussi vers le serveur.
    expect(await lireAttente()).toHaveLength(1);
  });

  it('la copie rend la modification comme le serveur, avec son numéro et sa version', async () => {
    await ecrireDonnee(ZONE, [{ id: 'a', nom: 'Bichette' }]);
    await envoyerLocal();

    const { modifications, curseur, encore } = await tirerLocal(0);
    expect(modifications).toHaveLength(1);
    expect(modifications[0]).toMatchObject({ rang: 1, zone: ZONE, identifiant: 'a', contenu: { id: 'a', nom: 'Bichette' }, version: 1 });
    expect(curseur).toBe(1);
    expect(encore).toBe(false);
  });

  it('une fiche modifiée deux fois prend la version suivante ; le journal garde les deux changements, rendus avec la version actuelle', async () => {
    await ecrireDonnee(ZONE, [{ id: 'a', nom: 'Bichette' }]);
    await envoyerLocal();
    await ecrireDonnee(ZONE, [{ id: 'a', nom: 'Bichette 2' }]);
    await envoyerLocal();

    // Comme le serveur : chaque changement du journal reçoit la fiche telle qu'elle est maintenant (version 2).
    const { modifications } = await tirerLocal(0);
    expect(modifications.map((m) => m.version)).toEqual([2, 2]);
    expect(modifications.every((m) => JSON.stringify(m.contenu) === JSON.stringify({ id: 'a', nom: 'Bichette 2' }))).toBe(true);
  });

  it('une réception après perte des données les remet sur l’appareil depuis la copie', async () => {
    await ecrireDonnee(ZONE, [{ id: 'a', nom: 'Bichette' }]);
    await envoyerLocal();
    // Le serveur a déjà reçu la fiche (sa file est vide), puis les données disparaissent de l'appareil (un écrasement, par exemple).
    await AsyncStorage.removeItem(CLE_ATTENTE);
    await AsyncStorage.removeItem(ZONE);

    const recues = await recevoirLocal();
    expect(recues).toBe(1);
    expect(JSON.parse((await AsyncStorage.getItem(ZONE)) as string)).toEqual([{ id: 'a', nom: 'Bichette' }]);
  });

  it('une réception ne touche pas une fiche qui attend encore d’être copiée', async () => {
    await ecrireDonnee(ZONE, [{ id: 'a', nom: 'Bichette' }]);
    await envoyerLocal();
    // Une modification plus récente, pas encore copiée : la copie ancienne ne doit pas l'écraser.
    await ecrireDonnee(ZONE, [{ id: 'a', nom: 'Bichette 3' }]);
    await recevoirLocal();
    expect(JSON.parse((await AsyncStorage.getItem(ZONE)) as string)).toEqual([{ id: 'a', nom: 'Bichette 3' }]);
  });

  it('une suppression est copiée, puis reçue comme une suppression', async () => {
    await ecrireDonnee(ZONE, [{ id: 'a' }, { id: 'b' }]);
    await envoyerLocal();
    await ecrireDonnee(ZONE, [{ id: 'b' }]);
    await envoyerLocal();

    const { modifications } = await tirerLocal(0);
    expect(modifications.find((m) => m.identifiant === 'a' && m.version === 2)?.contenu).toBeNull();
  });

  it('une fiche invalide est refusée sans bloquer les autres', async () => {
    const bilan = await pousserLocal(
      [
        { zone: 'zone invalide !', identifiant: 'x', contenu: 1 },
        { zone: ZONE, identifiant: 'a', contenu: 1 },
      ],
      'test',
    );
    expect(bilan.recu).toBe(1);
    expect(bilan.refusees).toEqual([{ zone: 'zone invalide !', identifiant: 'x', motif: 'Zone invalide.' }]);
  });

  it('une réception rend les modifications par lot, avec une suite à demander', async () => {
    const lot = Array.from({ length: 501 }, (_, i) => ({ zone: ZONE, identifiant: `f${i}`, contenu: { id: `f${i}` } }));
    await pousserLocal(lot, 'test');

    const premier = await tirerLocal(0);
    expect(premier.modifications).toHaveLength(500);
    expect(premier.encore).toBe(true);
    const suite = await tirerLocal(premier.curseur);
    expect(suite.modifications).toHaveLength(1);
    expect(suite.encore).toBe(false);
  });
});
