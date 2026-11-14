import type { AnalyseProduit, CritereAnalysePersonnalise, GradeCritere, ProduitAnalyse, ResultatParametre } from '@/features/settings/settings';

/**
 * Les analyses des produits finis (fromage, charcuterie) : les autocontrôles microbiologiques d'un produit de la ferme. Les critères sont ceux du
 * règlement (CE) n° 2073/2005 tels qu'on les retient d'ordinaire pour ces produits : de simples repères pour lire un résultat, jamais un avis
 * officiel — c'est le laboratoire et le plan de maîtrise sanitaire de la ferme qui font foi.
 */

/** Comment un paramètre se lit : une recherche dans 25 g (absence ou présence), ou un dénombrement en UFC par gramme. */
export type TypeParametre = 'absence' | 'ufc';

export interface ParametreAnalyse {
  id: string;
  type: TypeParametre;
  /** Le nom d'un critère personnalisé (un germe de la liste n'en a pas : son nom vient des textes). */
  nom?: string;
  /** Un critère noté : chaque analyse porte son grade A, B ou C (et non un jugement d'après un seuil). */
  grade?: boolean;
  /** Pour un dénombrement : le seuil de satisfaction (m) et le seuil limite (M), en UFC/g. Sans eux, le résultat se note sans être jugé. */
  m?: number;
  M?: number;
}

/** Les paramètres de chaque produit, dans l'ordre où on les saisit. */
export const PARAMETRES: Record<ProduitAnalyse, readonly ParametreAnalyse[]> = {
  fromage: [
    { id: 'listeria', type: 'absence' },
    { id: 'salmonelle', type: 'absence' },
    { id: 'staphylocoques', type: 'ufc', m: 10_000, M: 100_000 },
    { id: 'ecoli', type: 'ufc', m: 10_000, M: 100_000 },
    { id: 'enterotoxines', type: 'absence' },
  ],
  charcuterie: [
    { id: 'listeria', type: 'absence' },
    { id: 'salmonelle', type: 'absence' },
    { id: 'ecoli', type: 'ufc' },
    { id: 'staphylocoques', type: 'ufc' },
  ],
  // Un plat préparé (conserve, bocal) : les germes d'un produit prêt à consommer, et le test de stabilité à l'étuve d'une conserve appertisée.
  plat: [
    { id: 'stabilite', type: 'absence' },
    { id: 'listeria', type: 'absence' },
    { id: 'salmonelle', type: 'absence' },
    { id: 'clostridies', type: 'ufc' },
    { id: 'bacillus', type: 'ufc' },
    { id: 'ecoli', type: 'ufc' },
    { id: 'staphylocoques', type: 'ufc' },
  ],
  // Un savon (cosmétique) : les repères de la norme ISO 17516 (catégorie 2, produits hors contour des yeux et enfants de moins de trois ans).
  savon: [
    { id: 'flore_totale', type: 'ufc', m: 1000, M: 1000 },
    { id: 'levures_moisissures', type: 'ufc', m: 100, M: 100 },
    { id: 'pseudomonas', type: 'absence' },
    { id: 'staphylocoque_dore', type: 'absence' },
    { id: 'candida', type: 'absence' },
  ],
};

/** Les germes communs aux produits alimentaires : analysés d'office ; les autres de la liste s'ajoutent dans la roue du registre. */
export const GERMES_COMMUNS: readonly string[] = ['listeria', 'salmonelle', 'staphylocoques', 'ecoli'];

/**
 * Les germes à analyser pour un produit : ceux qu'on a choisis (à défaut, les germes communs ; un savon garde tous les siens). Les germes
 * viennent de la liste complète du produit (PARAMETRES), dans son ordre.
 */
export function criteresDuProduit(
  produit: ProduitAnalyse,
  choisis?: readonly string[],
  personnalises: readonly CritereAnalysePersonnalise[] = [],
): ParametreAnalyse[] {
  const tous: ParametreAnalyse[] = [
    ...PARAMETRES[produit],
    // Un critère personnalisé est un résultat décimal ; avec grade, chaque analyse porte en plus sa lettre A, B ou C.
    ...personnalises.map((c) => ({ id: c.id, type: 'ufc' as const, nom: c.nom, grade: c.note })),
  ];
  const ids = choisis ?? (produit === 'savon' ? PARAMETRES[produit].map((p) => p.id) : GERMES_COMMUNS);
  return tous.filter((p) => ids.includes(p.id));
}

/** Les réglages de l'exploitation qui portent les critères : les germes choisis par produit, et les critères personnalisés. */
export interface ReglagesCriteres {
  criteresAnalyses?: Partial<Record<ProduitAnalyse, string[]>>;
  criteresPersonnalises?: Partial<Record<ProduitAnalyse, CritereAnalysePersonnalise[]>>;
}

/** Les critères d'un produit d'après les réglages : ceux qu'il analyse, dans l'ordre de la liste puis des personnalisés. */
export function criteresDeLExploitation(produit: ProduitAnalyse, reglages: ReglagesCriteres | undefined): ParametreAnalyse[] {
  return criteresDuProduit(produit, reglages?.criteresAnalyses?.[produit], reglages?.criteresPersonnalises?.[produit]);
}

/** Les réglages sans un critère : retiré de ceux que le produit analyse, et supprimé de ses personnalisés s'il en est un. */
export function sansCritere(reglages: ReglagesCriteres | undefined, produit: ProduitAnalyse, id: string): Required<ReglagesCriteres> {
  const restants = criteresDeLExploitation(produit, reglages)
    .map((p) => p.id)
    .filter((x) => x !== id);
  return {
    criteresAnalyses: { ...reglages?.criteresAnalyses, [produit]: restants },
    criteresPersonnalises: {
      ...reglages?.criteresPersonnalises,
      [produit]: (reglages?.criteresPersonnalises?.[produit] ?? []).filter((c) => c.id !== id),
    },
  };
}

/** Le produit d'analyse d'un paramètre d'adresse (`?produit=`) : le fromage quand il est absent ou inconnu. */
export const produitAnalyse = (valeur: string | undefined): ProduitAnalyse =>
  valeur === 'charcuterie' || valeur === 'plat' || valeur === 'savon' ? valeur : 'fromage';

/** Le jugement d'un résultat : conforme, à surveiller (entre les deux seuils), ou non conforme. */
export type Verdict = 'conforme' | 'surveiller' | 'non_conforme';

/** Les grades d'un critère noté, dans l'ordre où on les propose. */
export const GRADES_CRITERE: readonly GradeCritere[] = ['A', 'B', 'C'];

/** Le verdict d'un grade : A conforme, B à surveiller, C non conforme (comme les grades du lait). */
export const VERDICT_PAR_GRADE: Record<GradeCritere, Verdict> = {
  A: 'conforme',
  B: 'surveiller',
  C: 'non_conforme',
};

const GRAVITE: Record<Verdict, number> = { conforme: 0, surveiller: 1, non_conforme: 2 };

/** Le jugement d'un résultat d'après les critères du paramètre ; rien quand il n'est pas saisi ou que le paramètre n'a pas de critère. */
export function evaluer(parametre: ParametreAnalyse, resultat: ResultatParametre | undefined): Verdict | undefined {
  if (resultat === undefined) return undefined;
  if (parametre.type === 'absence') {
    if (resultat === 'absence') return 'conforme';
    return resultat === 'presence' ? 'non_conforme' : undefined;
  }
  if (typeof resultat !== 'number' || parametre.m === undefined || parametre.M === undefined) return undefined;
  if (resultat <= parametre.m) return 'conforme';
  return resultat <= parametre.M ? 'surveiller' : 'non_conforme';
}

/** Le jugement d'une analyse : le pire de ceux de ses paramètres ; rien quand aucun n'est jugé. */
export function verdictDeLAnalyse(
  analyse: Pick<AnalyseProduit, 'produit' | 'resultats' | 'grades'>,
  criteres: readonly ParametreAnalyse[] = PARAMETRES[analyse.produit],
): Verdict | undefined {
  let pire: Verdict | undefined;
  for (const parametre of criteres) {
    // Un critère noté se juge sur son grade ; les autres, sur leur résultat et les repères du produit.
    const lettre = analyse.grades?.[parametre.id];
    const verdict = parametre.grade
      ? lettre
        ? VERDICT_PAR_GRADE[lettre]
        : undefined
      : evaluer(parametre, analyse.resultats[parametre.id]);
    if (verdict && (!pire || GRAVITE[verdict] > GRAVITE[pire])) pire = verdict;
  }
  return pire;
}

/** Les analyses d'un produit, de la plus récente à la plus ancienne. */
export const analysesDuProduit = (analyses: readonly AnalyseProduit[] | undefined, produit: ProduitAnalyse): AnalyseProduit[] =>
  (analyses ?? []).filter((a) => a.produit === produit).sort((a, b) => b.date.localeCompare(a.date));

/** Les jours entre une date passée et aujourd'hui (AAAA-MM-JJ). */
export function joursDepuis(date: string, aujourdhui: string): number {
  return Math.round((new Date(`${aujourdhui}T00:00:00Z`).getTime() - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000);
}

/** Un résultat saisi en texte : un nombre d'UFC/g (la virgule se tape telle quelle), ou rien quand le champ est vide ou invalide. */
export function nombreSaisi(texte: string): number | undefined {
  const t = texte.trim().replace(',', '.');
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
