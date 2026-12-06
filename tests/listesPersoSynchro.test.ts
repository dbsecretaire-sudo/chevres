import { describe, expect, it } from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSettings, updateSettings } from '@/features/settings/settings';
import { CLE_STOCKAGE } from '@/shared/constants/stockage';
import { cleStockage } from '@/shared/storage/etablissementActif';
import { CLE_CURSEUR, ecrireCurseur, ecrireDonneeRecue, estSynchronisable, lireAttente } from '@/shared/storage/depot';

const cleListes = () => cleStockage(CLE_STOCKAGE.LISTES_PERSO);

describe('listes de choix personnalisées : envoyées au serveur', () => {
  it('ont leur zone synchronisée, distincte des réglages locaux', () => {
    expect(estSynchronisable(cleListes())).toBe(true);
    expect(estSynchronisable(cleStockage(CLE_STOCKAGE.SETTINGS))).toBe(false);
  });

  it('une modification part vers le serveur une fois la première synchronisation faite', async () => {
    await AsyncStorage.removeItem(CLE_CURSEUR);
    await ecrireCurseur(1);
    await updateSettings({ exploitation: { listesPerso: { typesDocument: { masques: ['registre_parcellaire'] } } } });
    const attente = await lireAttente();
    expect(attente).toContainEqual(
      expect.objectContaining({
        zone: cleListes(),
        contenu: expect.objectContaining({
          typesDocument: expect.objectContaining({ masques: ['registre_parcellaire'] }),
        }),
      }),
    );
  });

  it('les listes reçues du serveur remplacent celles de l’appareil', async () => {
    await ecrireDonneeRecue(cleListes(), { typesDocument: { ajoutes: [{ id: 'perso:attestation', nom: 'Attestation' }] } });
    const { exploitation } = await getSettings();
    expect(exploitation?.listesPerso?.typesDocument?.ajoutes?.[0].nom).toBe('Attestation');
  });
});
