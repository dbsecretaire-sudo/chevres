import { formatDateFR } from '@/shared/utils/dates';

/** Les naissances nouvelles d'une saisie : la mère, les dates de naissance, et le nombre de mâles et de femelles. */
export interface NaissanceSaisie {
  mere: string;
  dates: string[];
  males: number;
  femelles: number;
}

/** Un sexe tel qu'il est enregistré (M / F) ou tel qu'on le tape. Rend undefined pour un sexe inconnu. */
function sexeDe(valeur: unknown): 'M' | 'F' | undefined {
  const bas = typeof valeur === 'string' ? valeur.trim().toLowerCase() : '';
  if (bas === 'm' || bas === 'male' || bas === 'mâle') return 'M';
  if (bas === 'f' || bas === 'femelle') return 'F';
  return undefined;
}

/**
 * La naissance d'une saisie : ses nouveaux animaux (qui ne sont pas encore dans la fiche actuelle) nés d'une mère, et qui ne sont pas des achats.
 * Rend undefined quand la saisie n'est pas une naissance.
 */
/**
 * Les éléments qu'une saisie ajoute. Une liste (un cheptel) : ceux qui ne sont pas encore dans la liste actuelle. Une fiche seule (une
 * naissance se saisit ainsi) : elle-même, si la fiche n'existe pas encore sur le serveur.
 */
export function elementsNouveaux(actuel: unknown, contenu: unknown): Record<string, unknown>[] {
  if (contenu === null || typeof contenu !== 'object') return [];
  if (!Array.isArray(contenu)) return actuel === null || actuel === undefined ? [contenu as Record<string, unknown>] : [];
  const existants = new Set(Array.isArray(actuel) ? actuel.map((a) => (a as { id?: unknown }).id) : []);
  return (contenu as Record<string, unknown>[]).filter((e) => !existants.has(e.id));
}

export function naissanceDeLaSaisie(actuel: unknown, contenu: unknown): NaissanceSaisie | undefined {
  const nouveaux = elementsNouveaux(actuel, contenu).filter(
    (e) =>
      typeof e.mereNumeroBoucle === 'string' &&
      e.mereNumeroBoucle.trim() !== '' &&
      !(typeof e.dateEntree === 'string' && e.dateEntree !== ''),
  );
  if (nouveaux.length === 0) return undefined;
  const dates = [...new Set(nouveaux.map((e) => e.dateNaissance).filter((d): d is string => typeof d === 'string' && d !== ''))].sort();
  return {
    mere: (nouveaux[0].mereNumeroBoucle as string).trim(),
    dates,
    males: nouveaux.filter((e) => sexeDe(e.sexe) === 'M').length,
    femelles: nouveaux.filter((e) => sexeDe(e.sexe) === 'F').length,
  };
}

/** Le sexe compté : « 1 Mâle », « 2 Mâles / 1 Femelle » (les mâles d'abord). */
function texteDesSexes(naissance: NaissanceSaisie): string {
  const parts: string[] = [];
  if (naissance.males > 0) parts.push(`${naissance.males} ${naissance.males > 1 ? 'Mâles' : 'Mâle'}`);
  if (naissance.femelles > 0) parts.push(`${naissance.femelles} ${naissance.femelles > 1 ? 'Femelles' : 'Femelle'}`);
  return parts.length > 0 ? parts.join(' / ') : '—';
}

/** Les trois lignes d'une naissance : la boucle de la mère, la date de naissance, le sexe. */
export function lignesNaissance(naissance: NaissanceSaisie): { libelle: string; valeur: string }[] {
  return [
    { libelle: 'Boucle de la mère', valeur: naissance.mere },
    { libelle: 'Date de naissance', valeur: naissance.dates.map((date) => formatDateFR(date)).join(', ') || '—' },
    { libelle: 'Sexe', valeur: texteDesSexes(naissance) },
  ];
}

/** Les trois lignes d'une saisie de naissance, ou undefined pour une autre saisie. */
export function lignesDeNaissance(actuel: unknown, contenu: unknown): { libelle: string; valeur: string }[] | undefined {
  const naissance = naissanceDeLaSaisie(actuel, contenu);
  return naissance ? lignesNaissance(naissance) : undefined;
}
