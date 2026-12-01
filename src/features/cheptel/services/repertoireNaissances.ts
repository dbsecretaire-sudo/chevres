import { ilYAMois } from '@/features/administration/services/miseBasRecente';
import type { Chevre } from '@/features/cheptel/types';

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
