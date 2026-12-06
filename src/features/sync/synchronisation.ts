import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { construireSauvegardeComplete, restaurerSauvegarde, type ResultatImport } from '@/features/sauvegarde/backup';
import {
  CLE_CONNEXION,
  ConflitDeSynchronisation,
  ConnexionExpiree,
  appeler,
  exploitationDeLaConnexion,
  jetonDeConnexion,
  lireConnexion,
} from '@/features/sync/connexion';

// La connexion vit dans son propre module (sans sauvegarde) : elle reste importable d'ici.
export { ConflitDeSynchronisation, ConnexionExpiree, appeler, exploitationDeLaConnexion, jetonDeConnexion, lireConnexion, seConnecter } from '@/features/sync/connexion';
export type { Connexion } from '@/features/sync/connexion';

const CLE_VERSION = 'troupeau:v1:sync-version';
/** La date de la dernière installation de l'APK vue par cet appareil : si elle change, l'APK a été réinstallé. */
const CLE_INSTALLATION = 'troupeau:v1:sync-installation';

/** Ce qui doit savoir qu'on s'est déconnecté (l'accès au compte de la ferme se referme). */
const ecouteursDeconnexion = new Set<() => void>();

/** Prévient à la déconnexion. Rend la fonction qui arrête l'écoute. */
export function surDeconnexion(ecouteur: () => void): () => void {
  ecouteursDeconnexion.add(ecouteur);
  return () => ecouteursDeconnexion.delete(ecouteur);
}

/** Oublie la connexion et la version connue de cet appareil. */
export async function seDeconnecter(): Promise<void> {
  // Le serveur supprime la session : le jeton ne sert plus, même s'il a été copié. Hors ligne, on efface quand même ici ; la session expire alors seule au bout de 30 jours.
  try {
    const connexion = await lireConnexion();
    if (connexion) await appeler('deconnexion', 'POST', { jeton: connexion.jeton });
  } catch {
    // Pas de réseau : rien à faire de plus.
  }
  await AsyncStorage.removeItem(CLE_CONNEXION);
  await AsyncStorage.removeItem(CLE_VERSION);
  ecouteursDeconnexion.forEach((ecouteur) => ecouteur());
}

/**
 * Une nouvelle installation de l'APK (Android) ferme la session, une seule fois : l'écran de connexion revient avant tout affichage.
 * La date de dernière installation du paquet sert de repère ; hors Android, elle est absente et rien ne se passe.
 */
export async function fermerSessionSiNouvelleInstallation(): Promise<void> {
  let installation: Date | undefined;
  try {
    installation = await Application.getLastUpdateTimeAsync();
  } catch {
    return; // Hors Android : la fonction n'existe pas.
  }
  if (!(installation instanceof Date)) return;
  const actuelle = String(installation.getTime());
  if ((await AsyncStorage.getItem(CLE_INSTALLATION)) === actuelle) return;
  await AsyncStorage.setItem(CLE_INSTALLATION, actuelle);
  await AsyncStorage.removeItem(CLE_CONNEXION);
  await AsyncStorage.removeItem(CLE_VERSION);
}

/**
 * Envoie la sauvegarde complète au serveur. Le serveur refuse (conflit) si quelqu'un a envoyé une version plus récente
 * depuis la dernière réception de cet appareil.
 */
export async function envoyerSauvegarde(): Promise<number> {
  const jeton = await jetonDeConnexion();
  const versionConnue = Number((await AsyncStorage.getItem(CLE_VERSION)) ?? 0);
  const donnees = await construireSauvegardeComplete();
  const { statut, json } = await appeler('ecrire', 'PUT', {
    jeton,
    corps: { etablissement: await exploitationDeLaConnexion(), version_attendue: versionConnue, donnees },
  });
  if (statut === 409) throw new ConflitDeSynchronisation(Number(json.version));
  if (statut === 401) throw new ConnexionExpiree(json.erreur);
  if (statut !== 200) throw new Error(json.erreur ?? 'Envoi impossible.');
  await AsyncStorage.setItem(CLE_VERSION, String(json.version));
  return Number(json.version);
}

/**
 * Attend une modification de l'exploitation après le numéro « depuis » (voir l'action attendre du serveur). Rend « changement » vrai dès qu'il y
 * en a une, ou faux après une vingtaine de secondes sans rien. Une connexion expirée lève ConnexionExpiree.
 */
export async function attendreChangement(depuis: number, signal?: AbortSignal): Promise<{ changement: boolean; curseur: number }> {
  const jeton = await jetonDeConnexion();
  const { statut, json } = await appeler('attendre', 'GET', {
    jeton,
    parametres: `&etablissement=${await exploitationDeLaConnexion()}&depuis=${depuis}`,
    signal,
  });
  if (statut === 401) throw new ConnexionExpiree(json.erreur);
  if (statut !== 200) throw new Error(json.erreur ?? 'Attente impossible.');
  return { changement: json.changement === true, curseur: Number(json.curseur) };
}

/** Reçoit la sauvegarde du serveur et la restaure sur cet appareil : elle remplace les données actuelles. */
export async function recevoirSauvegarde(): Promise<ResultatImport> {
  const jeton = await jetonDeConnexion();
  const { statut, json } = await appeler('lire', 'GET', {
    jeton,
    parametres: `&etablissement=${await exploitationDeLaConnexion()}`,
  });
  if (statut === 401) throw new ConnexionExpiree(json.erreur);
  if (statut !== 200) throw new Error(json.erreur ?? 'Réception impossible.');
  if (!json.donnees) throw new Error('Il n’y a pas encore de sauvegarde sur le serveur.');
  const resultat = await restaurerSauvegarde(json.donnees);
  await AsyncStorage.setItem(CLE_VERSION, String(json.version));
  return resultat;
}
