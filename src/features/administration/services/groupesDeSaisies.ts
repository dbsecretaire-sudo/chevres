import { elementsNouveaux, naissanceDeLaSaisie } from '@/features/administration/services/naissanceSaisie';

/** Une saisie telle qu'elle arrive : ce qui identifie son envoi (son auteur, son moment) et ce qu'elle écrit. */
export interface SaisieDuGroupe {
  id: number;
  zone: string;
  auteur: string;
  /** Le moment de l'envoi (« 2026-12-01 08:30:22 »). */
  cree_le: string;
  actuel: unknown;
  contenu: unknown;
}

/** Deux naissances de la même mère, du même auteur et aux mêmes dates, saisies à deux minutes d'écart au plus, forment un seul envoi. */
const FENETRE_D_ENVOI_MS = 2 * 60 * 1000;

/** Le moment de l'envoi, en millisecondes (« 2026-12-01 08:30:22 »). */
function instantDe(s: SaisieDuGroupe): number {
  const instant = Date.parse(s.cree_le.replace(' ', 'T'));
  return Number.isNaN(instant) ? 0 : instant;
}

/**
 * Les saisies regroupées par envoi, dans l'ordre d'arrivée. Les naissances de même auteur, même mère et mêmes dates qui se suivent à
 * deux minutes près forment un seul envoi (les jumeaux saisis ensemble, même à cheval sur une minute : 10:59:30 et 11:01:00). Les autres
 * saisies restent chacune seule.
 */
export function regrouperSaisies<T extends SaisieDuGroupe>(saisies: T[]): T[][] {
  const groupes: T[][] = [];
  /** Le dernier envoi ouvert pour chaque naissance (sa clé sans l'heure), et l'heure de sa dernière saisie. */
  const ouverts = new Map<string, { groupe: T[]; instant: number }>();
  for (const s of saisies) {
    const naissance = naissanceDeLaSaisie(s.actuel, s.contenu);
    if (!naissance) {
      groupes.push([s]);
      continue;
    }
    const cle = ['naissance', s.auteur, naissance.mere, naissance.dates.join(',')].join('|');
    const instant = instantDe(s);
    const ouvert = ouverts.get(cle);
    if (ouvert && Math.abs(instant - ouvert.instant) <= FENETRE_D_ENVOI_MS) {
      ouvert.groupe.push(s);
      ouvert.instant = instant;
    } else {
      const nouveau = { groupe: [s], instant };
      groupes.push(nouveau.groupe);
      ouverts.set(cle, nouveau);
    }
  }
  return groupes;
}

/**
 * Un envoi vu comme une seule saisie : ses fiches nouvelles réunies (les deux petits d'une même mise bas, par exemple). Une saisie seule
 * reste telle quelle.
 */
export function saisieDuGroupe<T extends SaisieDuGroupe>(membres: T[]): T {
  if (membres.length === 1) return membres[0];
  const contenu = membres.flatMap((m) => elementsNouveaux(m.actuel, m.contenu));
  return { ...membres[0], actuel: null, contenu };
}
