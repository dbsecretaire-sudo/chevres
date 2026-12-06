import { describe, expect, it } from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSettings, updateSettings } from '@/features/settings/settings';
import { CLE_STOCKAGE } from '@/shared/constants/stockage';
import { cleStockage } from '@/shared/storage/etablissementActif';
import { CLE_CURSEUR, ecrireCurseur, ecrireDonneeRecue, estSynchronisable, lireAttente } from '@/shared/storage/depot';

const cleRappels = () => cleStockage(CLE_STOCKAGE.RAPPELS_VALIDES);

describe('rappels validés : envoyés au serveur', () => {
  it('ont leur zone synchronisée, distincte des réglages locaux', () => {
    expect(estSynchronisable(cleRappels())).toBe(true);
    expect(estSynchronisable(cleStockage(CLE_STOCKAGE.SETTINGS))).toBe(false);
  });

  it('une validation part vers le serveur une fois la première synchronisation faite', async () => {
    await AsyncStorage.removeItem(CLE_CURSEUR);
    await ecrireCurseur(1);
    await updateSettings({ exploitation: { rappelsValides: ['rsa:2026-T3'] } });
    const attente = await lireAttente();
    expect(attente).toContainEqual(expect.objectContaining({ zone: cleRappels(), contenu: ['rsa:2026-T3'] }));
  });

  it('les validations reçues du serveur remplacent celles de l’appareil', async () => {
    await ecrireDonneeRecue(cleRappels(), ['urssaf:2026-09']);
    const { exploitation } = await getSettings();
    expect(exploitation?.rappelsValides).toEqual(['urssaf:2026-09']);
  });
});
