import AsyncStorage from '@react-native-async-storage/async-storage';
import { getIdEtablissementActif } from '@/shared/storage/etablissementActif';

/**
 * La connexion au serveur de synchronisation : son adresse, le compte, l'appel de l'API. Ce module ne dépend d'aucune sauvegarde : les
 * modules qui n'ont besoin que de l'appel (les fichiers, l'exploitation) l'importent d'ici, et non de la synchronisation complète (qui
 * passe par les sauvegardes, et ferait une boucle d'imports).
 */

/** L'adresse de l'API de synchronisation, sur l'hébergement OVH. */
const URL_SERVEUR_SYNC = 'https://chevres.pronta.corsica/api/index.php';

/** L'exploitation par défaut du serveur : celle des comptes créés avant les accès multiples, et celle de l'administrateur sans exploitation. */
const EXPLOITATION_PAR_DEFAUT = 'exploitation';

export const CLE_CONNEXION = 'troupeau:v1:sync-connexion';

export interface Connexion {
  jeton: string;
  identifiant: string;
  /** Quand la connexion a été faite (en millisecondes), pour information. */
  obtenueLe?: number;
  /** Le rôle du compte, renvoyé par le serveur : « administrateur », « moderateur » ou « utilisateur ». Absent sur un serveur ancien (traité comme modérateur). */
  role?: string;
  /** Les exploitations ouvertes à ce compte (vide pour l'administrateur, qui les voit toutes). */
  exploitations?: string[];
  /** La première exploitation du compte, pour les anciennes versions du serveur. */
  etablissement?: string | null;
}

/** Le serveur a une version plus récente que celle de cet appareil : il faut recevoir avant d'envoyer. */
export class ConflitDeSynchronisation extends Error {
  constructor(readonly versionServeur: number) {
    super('Conflit de synchronisation');
  }
}

/** La connexion n'est plus valable (ou n'a jamais été faite) : il faut se reconnecter. */
export class ConnexionExpiree extends Error {}

export async function lireConnexion(): Promise<Connexion | null> {
  const brut = await AsyncStorage.getItem(CLE_CONNEXION);
  if (!brut) return null;
  // La connexion reste valable jusqu'à la déconnexion (ou jusqu'à ce que le serveur la refuse) : le code d'accès protège l'ouverture de l'application.
  return JSON.parse(brut) as Connexion;
}

/**
 * L'exploitation que cet appareil synchronise : la première du compte connecté. Un compte sans exploitation (l'administrateur) et
 * un appareil non connecté utilisent l'exploitation par défaut.
 */
export async function exploitationDeLaConnexion(): Promise<string> {
  // L'établissement actif est l'exploitation synchronisée : pour un modérateur ou un utilisateur, c'est la seule qu'il a.
  return getIdEtablissementActif() || EXPLOITATION_PAR_DEFAUT;
}

/** Appelle une action de l'API et rend le code HTTP avec la réponse en JSON. */
export async function appeler(
  action: string,
  methode: 'GET' | 'POST' | 'PUT',
  { corps, parametres = '', jeton, signal }: { corps?: unknown; parametres?: string; jeton?: string; signal?: AbortSignal } = {},
): Promise<{ statut: number; json: any }> {
  const reponse = await fetch(`${URL_SERVEUR_SYNC}?r=${action}${parametres}`, {
    method: methode,
    headers: {
      'Content-Type': 'application/json',
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    },
    body: corps === undefined ? undefined : JSON.stringify(corps),
    signal,
  });
  const json = await reponse.json().catch(() => ({}));
  return { statut: reponse.status, json };
}

export async function jetonDeConnexion(): Promise<string> {
  const connexion = await lireConnexion();
  if (!connexion) throw new ConnexionExpiree('Connecte-toi d’abord.');
  return connexion.jeton;
}

/** Connecte cet appareil : son jeton est gardé, le mot de passe ne l'est pas. */
export async function seConnecter(identifiant: string, motDePasse: string): Promise<void> {
  const { statut, json } = await appeler('connexion', 'POST', {
    corps: { identifiant, mot_de_passe: motDePasse },
  });
  if (statut !== 200) throw new Error(json.erreur ?? 'Connexion impossible.');
  const connexion: Connexion = {
    jeton: json.jeton,
    identifiant: json.identifiant,
    obtenueLe: Date.now(),
    role: json.role,
    exploitations: Array.isArray(json.exploitations) ? json.exploitations : [],
    etablissement: json.etablissement ?? null,
  };
  await AsyncStorage.setItem(CLE_CONNEXION, JSON.stringify(connexion));
}
