import { ilYAMois } from '@/features/administration/services/miseBasRecente';
import type { Chevre } from '@/features/cheptel/types';
import { LABEL_SEXE } from '@/shared/textes/libelles';
import { formatDateFR } from '@/shared/utils/dates';

/** Une mère qui a mis bas sur la période : son n° de boucle, la date de sa dernière mise bas, et ses petits de la période. */
export interface MereDuRepertoire {
  mere: string;
  derniereMiseBas: string;
  petits: Chevre[];
}

/** Les mois du répertoire : les mises bas des six derniers mois. */
export const MOIS_REPERTOIRE = 6;

/**
 * Les mères qui ont mis bas dans les `mois` derniers mois (jusqu'à `aujourdhui`, inclus), triées par numéro de boucle (le 2 avant le 10).
 * Une naissance sans mère, ou dont la date est dans le futur, n'entre pas dans le répertoire.
 */
export function repertoireDesMeres(chevres: Chevre[], aujourdhui: string, mois: number = MOIS_REPERTOIRE): MereDuRepertoire[] {
  const debut = ilYAMois(aujourdhui, mois);
  const parMere = new Map<string, Chevre[]>();
  for (const c of chevres) {
    const mere = c.mereNumeroBoucle?.trim();
    if (!mere || !c.dateNaissance) continue;
    if (c.dateNaissance < debut || c.dateNaissance > aujourdhui) continue;
    parMere.set(mere, [...(parMere.get(mere) ?? []), c]);
  }
  return [...parMere.entries()]
    .map(([mere, petits]) => {
      const dates = petits.map((p) => p.dateNaissance).sort();
      return { mere, derniereMiseBas: dates[dates.length - 1], petits };
    })
    .sort((a, b) => a.mere.localeCompare(b.mere, 'fr', { numeric: true }));
}

/** Sans accents ni majuscules : « male » trouve « Mâle », « 30/11 » trouve « 30/11/2026 ». */
const normaliser = (texte: string): string => texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Tout ce qu'une naissance porte, où la recherche regarde : la mère, les dates (en jj/mm/aaaa et en aaaa-mm-jj), le sexe (Mâle, Femelle, M, F),
 * et chaque champ de chaque petit (sa boucle, son nom, son statut…).
 */
export function texteDeRecherche(m: MereDuRepertoire): string {
  const morceaux: string[] = [m.mere, m.derniereMiseBas, formatDateFR(m.derniereMiseBas), String(m.petits.length)];
  for (const p of m.petits) {
    for (const [cle, valeur] of Object.entries(p)) {
      if (cle !== 'id' && (typeof valeur === 'string' || typeof valeur === 'number')) morceaux.push(String(valeur));
    }
    morceaux.push(LABEL_SEXE[p.sexe], formatDateFR(p.dateNaissance));
    if (p.dateStatut) morceaux.push(formatDateFR(p.dateStatut));
  }
  return normaliser(morceaux.join(' '));
}

/** Les mères du répertoire dont la fiche (la mère et ses petits) contient tous les mots tapés, dans n'importe quel ordre. */
export function filtrerRepertoire(meres: MereDuRepertoire[], recherche: string): MereDuRepertoire[] {
  const mots = normaliser(recherche).trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return meres;
  return meres.filter((m) => {
    const texte = texteDeRecherche(m);
    return mots.every((mot) => texte.includes(mot));
  });
}
