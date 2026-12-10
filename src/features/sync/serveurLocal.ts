import AsyncStorage from '@react-native-async-storage/async-storage';
import { PREFIXE_STOCKAGE } from '@/shared/constants/stockage';
import type { Modification } from '@/shared/storage/fiches';

// La copie locale : un petit serveur sur l'appareil. Elle reçoit les modifications comme le serveur (une version par fiche, et un journal
// numéroté), et les rend à la demande. Elle reste dans le stockage de l'application, à part des données de travail et hors de la synchronisation.

/** Une fiche de la copie locale : sa version actuelle (contenu null = fiche supprimée). */
interface FicheLocale {
  contenu: unknown | null;
  version: number;
  modifie_le: string;
  modifie_par: string;
}

/** Une entrée du journal local : le numéro du changement, et la fiche touchée. */
interface EntreeJournal {
  rang: number;
  zone: string;
  identifiant: string;
}

/** Une modification rendue par la copie locale, comme le serveur la rend (avec le numéro du journal). */
export interface ModificationLocale {
  rang: number;
  zone: string;
  identifiant: string;
  contenu: unknown | null;
  version: number;
  modifie_le: string | null;
  modifie_par: string | null;
}

/** Le nombre maximal de changements rendus par une réception (comme le serveur). */
const LIMITE_LECTURE = 500;

/** Chaque fiche de la copie locale a sa clé ; le journal, le curseur et les dates ont les leurs. */
const PREFIXE_FICHE = `${PREFIXE_STOCKAGE}sync-local-fiche:`;
export const CLE_JOURNAL_LOCAL = `${PREFIXE_STOCKAGE}sync-local-journal`;
/** Le numéro du dernier changement reçu de la copie locale (absent avant la première réception). */
export const CLE_CURSEUR_LOCAL = `${PREFIXE_STOCKAGE}sync-local-curseur`;
/** La date de la première copie de l'appareil : elle a tout mis dans la file de la copie locale. */
export const CLE_PREMIERE_COPIE_LOCALE = `${PREFIXE_STOCKAGE}sync-local-initialisee`;
/** La date de la dernière copie (envoi ou réception) faite en local. */
export const CLE_DERNIERE_SYNC_LOCALE = `${PREFIXE_STOCKAGE}sync-local-derniere`;

const cleFiche = (zone: string, identifiant: string): string =>
  `${PREFIXE_FICHE}${encodeURIComponent(zone)}/${encodeURIComponent(identifiant)}`;

async function lireJson<T>(cle: string): Promise<T | undefined> {
  const brut = await AsyncStorage.getItem(cle);
  if (brut === null) return undefined;
  try {
    return JSON.parse(brut) as T;
  } catch {
    return undefined;
  }
}

async function lireJournal(): Promise<EntreeJournal[]> {
  return (await lireJson<EntreeJournal[]>(CLE_JOURNAL_LOCAL)) ?? [];
}

async function lireFiche(zone: string, identifiant: string): Promise<FicheLocale | undefined> {
  return lireJson<FicheLocale>(cleFiche(zone, identifiant));
}

/** Une zone et un identifiant acceptés par la copie locale (les mêmes règles que le serveur). */
function motifDeRefus(modification: Modification): string | null {
  if (!/^[A-Za-z0-9_.:\-]{1,128}$/.test(modification.zone)) return 'Zone invalide.';
  if (typeof modification.identifiant !== 'string' || modification.identifiant === '' || modification.identifiant.length > 191) {
    return 'Identifiant invalide.';
  }
  return null;
}

/** Le bilan d'un envoi à la copie locale : les modifications acceptées, et celles qui ont été refusées (avec leur motif). */
export interface BilanLocal {
  recu: number;
  refusees: { zone: string; identifiant: string; motif: string }[];
}

/**
 * Copie des modifications dans la copie locale : chaque fiche reçoit une version de plus, et chaque changement rejoint le journal. Une fiche
 * refusée n'empêche pas les autres ; elle est rendue dans « refusees ».
 */
export async function pousserLocal(modifications: Modification[], auteur: string): Promise<BilanLocal> {
  const refusees: BilanLocal['refusees'] = [];
  const journal = await lireJournal();
  let recu = 0;
  for (const modification of modifications) {
    const motif = motifDeRefus(modification);
    if (motif !== null) {
      refusees.push({ zone: modification.zone, identifiant: modification.identifiant, motif });
      continue;
    }
    const actuelle = await lireFiche(modification.zone, modification.identifiant);
    const fiche: FicheLocale = {
      contenu: modification.contenu ?? null,
      version: (actuelle?.version ?? 0) + 1,
      modifie_le: new Date().toISOString(),
      modifie_par: auteur,
    };
    await AsyncStorage.setItem(cleFiche(modification.zone, modification.identifiant), JSON.stringify(fiche));
    journal.push({ rang: journal.length + 1, zone: modification.zone, identifiant: modification.identifiant });
    recu++;
  }
  await AsyncStorage.setItem(CLE_JOURNAL_LOCAL, JSON.stringify(journal));
  return { recu, refusees };
}

/**
 * Rend les changements survenus après le numéro « depuis » du journal local, dans l'ordre, avec la version actuelle de chaque fiche.
 * « curseur » est le numéro à demander la fois suivante ; « encore » dit s'il reste des changements à récupérer.
 */
export async function tirerLocal(depuis: number): Promise<{ modifications: ModificationLocale[]; curseur: number; encore: boolean }> {
  const entrees = (await lireJournal()).filter((entree) => entree.rang > depuis).slice(0, LIMITE_LECTURE);
  const modifications: ModificationLocale[] = [];
  for (const entree of entrees) {
    const fiche = await lireFiche(entree.zone, entree.identifiant);
    modifications.push({
      rang: entree.rang,
      zone: entree.zone,
      identifiant: entree.identifiant,
      contenu: fiche?.contenu ?? null,
      version: fiche?.version ?? 0,
      modifie_le: fiche?.modifie_le ?? null,
      modifie_par: fiche?.modifie_par ?? null,
    });
  }
  return {
    modifications,
    curseur: entrees.length > 0 ? entrees[entrees.length - 1].rang : depuis,
    encore: entrees.length === LIMITE_LECTURE,
  };
}

/** Le numéro du dernier changement reçu de la copie locale, ou undefined avant la première réception. */
export async function lireCurseurLocal(): Promise<number | undefined> {
  const brut = await AsyncStorage.getItem(CLE_CURSEUR_LOCAL);
  if (brut === null) return undefined;
  const numero = Number(brut);
  return Number.isInteger(numero) && numero >= 0 ? numero : undefined;
}

export async function ecrireCurseurLocal(numero: number): Promise<void> {
  await AsyncStorage.setItem(CLE_CURSEUR_LOCAL, String(numero));
}
