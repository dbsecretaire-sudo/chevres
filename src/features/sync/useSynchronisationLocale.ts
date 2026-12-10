import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { reappliquerEspeces } from '@/features/etablissements/repository';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { envoyerLocal, recevoirLocal } from '@/features/sync/moteurLocal';
import { CLE_DERNIERE_SYNC_LOCALE } from '@/features/sync/serveurLocal';
import { lireAttenteLocale } from '@/shared/storage/depot';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.synchronisation;

/** Ce que fait la copie locale en ce moment, pour désactiver les boutons pendant ce temps. */
type Occupation = 'envoi' | 'reception' | null;

/** La copie locale de l'appareil : envoyer les modifications dans la copie, et les recevoir de la copie. Sans réseau. */
export function useSynchronisationLocale() {
  const { refreshSettings } = useAppSettings();
  const { recharger } = useEtablissement();
  const [occupe, setOccupe] = useState<Occupation>(null);
  const [enAttente, setEnAttente] = useState(0);
  const [derniere, setDerniere] = useState<string | null>(null);

  const actualiser = async () => {
    setEnAttente((await lireAttenteLocale()).length);
    setDerniere(await AsyncStorage.getItem(CLE_DERNIERE_SYNC_LOCALE));
  };

  useEffect(() => {
    lireAttenteLocale().then((file) => setEnAttente(file.length)).catch(() => setEnAttente(0));
    AsyncStorage.getItem(CLE_DERNIERE_SYNC_LOCALE).then(setDerniere).catch(() => undefined);
  }, []);

  const envoyer = async () => {
    setOccupe('envoi');
    try {
      const bilan = await envoyerLocal();
      await actualiser();
      if (bilan.refusees.length > 0) Alert.alert(T.erreurTitre, T.refuseesLocale(bilan.refusees.length));
      else Alert.alert(T.copieEnvoyee, T.copieEnvoyeeTexte);
    } catch (erreur) {
      Alert.alert(T.erreurTitre, erreur instanceof Error ? erreur.message : String(erreur));
    } finally {
      setOccupe(null);
    }
  };

  const recevoir = async () => {
    setOccupe('reception');
    try {
      await recevoirLocal();
      // Les données reçues s'affichent tout de suite, comme après une synchronisation avec le serveur.
      await reappliquerEspeces().catch(() => undefined);
      await recharger();
      await refreshSettings();
      await actualiser();
      Alert.alert(T.copieRecue, T.copieRecueTexte);
    } catch (erreur) {
      Alert.alert(T.erreurTitre, erreur instanceof Error ? erreur.message : String(erreur));
    } finally {
      setOccupe(null);
    }
  };

  return { occupe, enAttente, derniere, envoyer, recevoir };
}
