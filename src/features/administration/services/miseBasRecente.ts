import { formatDateFR } from '@/shared/utils/dates';

/** Une alerte de mise bas ne se déclenche que si la mère a mis bas dans ces six mois qui précèdent l'enregistrement de la saisie. */
export const MOIS_ALERTE_MISE_BAS = 6;

const deuxChiffres = (n: number) => String(n).padStart(2, '0');

/** La date (AAAA-MM-JJ) d'il y a `mois` mois : le même jour, ou le dernier jour du mois s'il n'existe pas ce jour-là. */
export function ilYAMois(iso: string, mois: number): string {
  const [annee, moisDeLAnnee, jour] = iso.split('-').map(Number);
  const premierDuMois = new Date(annee, moisDeLAnnee - 1 - mois, 1);
  const dernierJour = new Date(premierDuMois.getFullYear(), premierDuMois.getMonth() + 1, 0).getDate();
  return `${premierDuMois.getFullYear()}-${deuxChiffres(premierDuMois.getMonth() + 1)}-${deuxChiffres(Math.min(jour, dernierJour))}`;
}

/**
 * Les mises bas d'une mère qui tombent dans les six mois avant l'enregistrement de la saisie, sans les dates postérieures.
 * `creeLe` est la date d'enregistrement (« 2026-12-01 08:30:22.840 » : seul son jour compte).
 */
export function misesBasRecentes(dates: string[], creeLe: string): string[] {
  const fin = creeLe.slice(0, 10);
  const debut = ilYAMois(fin, MOIS_ALERTE_MISE_BAS);
  return [...new Set(dates)].filter((date) => date >= debut && date <= fin).sort();
}

/**
 * Les alertes d'une saisie : pour chaque nouvelle naissance (un élément qui n'est pas encore dans la fiche actuelle) dont la mère a mis
 * bas dans les six mois avant l'enregistrement. `misesBas` donne, pour chaque mère (son n° de boucle), les dates de ses mises bas connues.
 */
export function alertesMiseBas(
  actuel: unknown,
  contenu: unknown,
  creeLe: string,
  misesBas: Record<string, string[]>,
): string[] {
  if (!Array.isArray(contenu)) return [];
  const existants = new Set(Array.isArray(actuel) ? actuel.map((a) => (a as { id?: unknown }).id) : []);
  const meres = new Set<string>();
  for (const element of contenu as { id?: unknown; mereNumeroBoucle?: unknown }[]) {
    if (existants.has(element.id)) continue;
    if (typeof element.mereNumeroBoucle === 'string' && element.mereNumeroBoucle.trim()) {
      meres.add(element.mereNumeroBoucle.trim());
    }
  }
  return [...meres].flatMap((mere) => {
    const dates = misesBasRecentes(misesBas[mere] ?? [], creeLe);
    return dates.length > 0
      ? [`Cette chèvre (n° ${mere}) a déjà mis bas le ${dates.map((date) => formatDateFR(date)).join(', ')}`]
      : [];
  });
}
