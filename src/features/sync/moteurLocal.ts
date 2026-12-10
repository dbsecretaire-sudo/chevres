import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ajouterAttenteLocale,
  ecrireDonneeRecue,
  estSynchronisable,
  fichesEnAttente,
  lireAttente,
  lireAttenteLocale,
  lireValeurLocale,
  prevenirReception,
  retirerDeAttenteLocale,
} from '@/shared/storage/depot';
import { appliquerModification, modificationsDe, type Modification } from '@/shared/storage/fiches';
import {
  CLE_DERNIERE_SYNC_LOCALE,
  CLE_PREMIERE_COPIE_LOCALE,
  lireCurseurLocal,
  ecrireCurseurLocal,
  pousserLocal,
  tirerLocal,
  type BilanLocal,
} from '@/features/sync/serveurLocal';

/** Nombre maximal de modifications copiées par tour (comme pour le serveur). */
const TAILLE_LOT_LOCAL = 200;

/** Une seule copie à la fois : sinon deux envois pourraient se mêler dans la file. */
let enCours: Promise<unknown> | null = null;

function enExclusivite<T>(travail: () => Promise<T>): Promise<T> {
  const suite = (enCours ?? Promise.resolve()).then(travail, travail);
  enCours = suite.catch(() => undefined);
  return suite;
}

const cleFiche = (modification: { zone: string; identifiant: string }) => `${modification.zone}\u0000${modification.identifiant}`;

/**
 * Copie sur l'appareil ce qui n'y est pas encore. La toute première fois, toutes les données de l'appareil partent dans la copie (comme la
 * première synchronisation vers le serveur) ; ensuite, seules les modifications faites depuis la dernière copie.
 */
export function envoyerLocal(): Promise<BilanLocal> {
  return enExclusivite(async () => {
    if ((await AsyncStorage.getItem(CLE_PREMIERE_COPIE_LOCALE)) === null) {
      for (const cle of (await AsyncStorage.getAllKeys()).filter(estSynchronisable)) {
        const valeur = await lireValeurLocale(cle);
        if (valeur === undefined) continue;
        await ajouterAttenteLocale(modificationsDe(cle, undefined, valeur));
      }
      await AsyncStorage.setItem(CLE_PREMIERE_COPIE_LOCALE, new Date().toISOString());
    }

    const bilan: BilanLocal = { recu: 0, refusees: [] };
    for (;;) {
      const file = await lireAttenteLocale();
      if (file.length === 0) break;
      const lot: Modification[] = file.slice(0, TAILLE_LOT_LOCAL);
      const partie = await pousserLocal(lot, 'cet appareil');
      bilan.refusees.push(...partie.refusees);
      bilan.recu += partie.recu;
      // Les modifications du lot sont copiées (ou refusées) : elles quittent la file de la copie, et la boucle avance.
      await retirerDeAttenteLocale(lot);
    }
    await AsyncStorage.setItem(CLE_DERNIERE_SYNC_LOCALE, new Date().toISOString());
    return bilan;
  });
}

/**
 * Reçoit de la copie locale ce qui y a changé depuis la dernière réception, et l'applique sur l'appareil. Une fiche qui a une modification pas
 * encore copiée (ni envoyée au serveur) est gardée telle quelle. Rend le nombre de modifications reçues.
 */
export function recevoirLocal(): Promise<number> {
  return enExclusivite(async () => {
    let recues = 0;
    for (;;) {
      const depuis = (await lireCurseurLocal()) ?? 0;
      const { modifications, curseur, encore } = await tirerLocal(depuis);
      const enAttenteServeur = fichesEnAttente(await lireAttente());
      const enAttenteLocale = fichesEnAttente(await lireAttenteLocale());
      const zonesModifiees = new Set<string>();
      for (const modification of modifications) {
        recues++;
        if (!estSynchronisable(modification.zone)) continue;
        const cle = cleFiche(modification);
        if (enAttenteServeur.has(cle) || enAttenteLocale.has(cle)) continue;
        const locale = await lireValeurLocale(modification.zone);
        const nouvelle = appliquerModification(locale, modification);
        if (JSON.stringify(nouvelle) === JSON.stringify(locale)) continue;
        await ecrireDonneeRecue(modification.zone, nouvelle);
        zonesModifiees.add(modification.zone);
      }
      for (const zone of zonesModifiees) await prevenirReception(zone);

      await ecrireCurseurLocal(curseur);
      if (!encore) {
        await AsyncStorage.setItem(CLE_DERNIERE_SYNC_LOCALE, new Date().toISOString());
        return recues;
      }
    }
  });
}
