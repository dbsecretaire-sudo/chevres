import { elementsNouveaux, naissanceDeLaSaisie } from '@/features/administration/services/naissanceSaisie';
import { idsDesAnimaux } from '@/features/comptabilite/utils/ventes';

/** Une saisie telle qu'elle arrive : ce qui identifie son envoi (son auteur, son moment) et ce qu'elle écrit. */
export interface SaisieDuGroupe {
  id: number;
  zone: string;
  /** L'identifiant de la fiche écrite (l'animal, pour une saisie du cheptel). */
  identifiant?: string;
  auteur: string;
  /** Le moment de l'envoi (« 2026-12-01 08:30:22 »). */
  cree_le: string;
  actuel: unknown;
  contenu: unknown;
  /** L'action qui a écrit la saisie (une commande finalisée) : toutes les saisies d'un même groupe ne font qu'un envoi. */
  groupe?: string | null;
}

/** Vrai pour une saisie de commande (ou de client) : c'est elle qui donne le titre du groupe. */
const estCommande = (s: SaisieDuGroupe): boolean => /(^|:)(commercial|clients)$/.test(s.zone);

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
/**
 * Les changements de statut des animaux d'une vente de commande (posés à la synchronisation, parfois avant le groupe) rejoignent la commande :
 * une saisie sans groupe, sur un animal désigné par une vente qui a un groupe, prend ce groupe.
 */
function rattacherAnimauxDesVentes<T extends SaisieDuGroupe>(saisies: T[]): T[] {
  const groupeDeAnimal = new Map<string, string>();
  for (const s of saisies) {
    if (!s.groupe) continue;
    const fiches = Array.isArray(s.contenu) ? s.contenu : [s.contenu];
    for (const fiche of fiches) {
      const animaux = (fiche as { animaux?: unknown } | null)?.animaux;
      if (typeof animaux !== 'string') continue;
      for (const id of idsDesAnimaux({ animaux })) groupeDeAnimal.set(id, s.groupe);
    }
  }
  if (groupeDeAnimal.size === 0) return saisies;
  return saisies.map((s) => {
    const groupe = s.groupe ?? (s.identifiant ? groupeDeAnimal.get(s.identifiant) : undefined);
    return groupe && groupe !== s.groupe ? { ...s, groupe } : s;
  });
}

export function regrouperSaisies<T extends SaisieDuGroupe>(saisies: T[]): T[][] {
  const groupes: T[][] = [];
  /** Le groupe de chaque action (une commande finalisée) : ses saisies, où qu'elles soient dans la file, forment une seule carte. */
  const parGroupe = new Map<string, T[]>();
  /** Le dernier envoi ouvert pour chaque naissance (sa clé sans l'heure), et l'heure de sa dernière saisie. */
  const ouverts = new Map<string, { groupe: T[]; instant: number }>();
  for (const s of rattacherAnimauxDesVentes(saisies)) {
    if (s.groupe) {
      const ouvert = parGroupe.get(s.groupe);
      if (ouvert) ouvert.push(s);
      else {
        const nouveau = [s];
        groupes.push(nouveau);
        parGroupe.set(s.groupe, nouveau);
      }
      continue;
    }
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
  // Une action en groupe (une commande finalisée) : la carte se lit par la commande, et ses lignes se détaillent à part.
  if (membres[0].groupe) {
    const commande = membres.find(estCommande) ?? membres[0];
    return { ...commande, actuel: null, contenu: null };
  }
  const contenu = membres.flatMap((m) => elementsNouveaux(m.actuel, m.contenu));
  return { ...membres[0], actuel: null, contenu };
}
