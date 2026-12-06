import type { Chevre } from '@/features/cheptel/types';

/**
 * La date de la dernière mise bas de chaque mère (son n° de boucle), toutes années confondues : la naissance la plus récente de ses petits,
 * vivants ou non. Une mère sans petit n'apparaît pas.
 */
export function derniereMiseBasParMere(cheptel: readonly Chevre[]): Record<string, string> {
  const resultat: Record<string, string> = {};
  for (const c of cheptel) {
    if (!c.mereNumeroBoucle || !c.dateNaissance) continue;
    const actuelle = resultat[c.mereNumeroBoucle];
    if (!actuelle || c.dateNaissance > actuelle) resultat[c.mereNumeroBoucle] = c.dateNaissance;
  }
  return resultat;
}
