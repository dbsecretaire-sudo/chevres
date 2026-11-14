import type { DocumentIdentification } from '@/features/identification/types';
import type { Controle } from '@/features/exploitation/types';
import type { AnalyseProduit } from '@/features/settings/settings';
import type { VisiteVeterinaire } from '@/features/sante/types';
import { estBilanSanitaire } from '@/features/sante/services/bilanSanitaire';
import type { LotFromage, RecetteDeFabrication } from '@/features/stock/types';
import { FAMILLE_CONTROLE } from '@/shared/constants/controles';
import { ETAPE_ATELIER } from '@/shared/constants/cadreAtelier';

/** Les démarches du cadre qui se cochent d'elles-mêmes, d'après les données de l'application. */
export const ETAPES_SYNCHRONISEES: readonly string[] = [
  ETAPE_ATELIER.DECLARATION_ACTIVITE,
  ETAPE_ATELIER.SANTE_TROUPEAU,
  ETAPE_ATELIER.ANALYSES,
  ETAPE_ATELIER.ETIQUETAGE,
];

/**
 * L'étiquetage est complet quand chaque lot de production a son numéro, et que chaque recette a ses ingrédients. (Les allergènes ne sont pas encore
 * une donnée des recettes : ils seront à ajouter au même endroit.)
 */
export const etiquetageComplet = (lots: LotFromage[], recettes: RecetteDeFabrication[]): boolean =>
  lots.length > 0 && lots.every((lot) => lot.numero.trim() !== '') && recettes.length > 0 && recettes.every((r) => r.ingredients.length > 0);

/**
 * Ce qui est fait pour chaque démarche synchronisée : la déclaration d'activité quand un document de son dossier existe ; le bilan sanitaire
 * quand une visite de bilan est notée cette année ; l'analyse (un autocontrôle, pas un contrôle d'organisme) quand une analyse est notée cette année,
 * du lait ou d'un produit de l'atelier (fromage, charcuterie, plat, savon) ; l'étiquetage quand il est complet.
 */
export function etatSynchro(donnees: {
  documents: DocumentIdentification[];
  visites: VisiteVeterinaire[];
  controles: Controle[];
  /** Les analyses des produits finis (le registre de l'atelier), toutes catégories confondues. */
  analysesProduits: AnalyseProduit[];
  /** L'année du cadre : seules les analyses de cette année comptent. */
  annee: number;
  lots: LotFromage[];
  recettes: RecetteDeFabrication[];
}): Record<string, boolean> {
  const analyseDeLaProduction = donnees.analysesProduits.some((a) => a.date.startsWith(String(donnees.annee)));
  return {
    [ETAPE_ATELIER.DECLARATION_ACTIVITE]: donnees.documents.some((d) => d.dossier === ETAPE_ATELIER.DECLARATION_ACTIVITE),
    [ETAPE_ATELIER.SANTE_TROUPEAU]: donnees.visites.some(estBilanSanitaire),
    [ETAPE_ATELIER.ANALYSES]: analyseDeLaProduction || donnees.controles.some((c) => c.famille === FAMILLE_CONTROLE.ANALYSE),
    [ETAPE_ATELIER.ETIQUETAGE]: etiquetageComplet(donnees.lots, donnees.recettes),
  };
}

/** Ce que l'application sait d'une démarche synchronisée : la date de sa dernière démarche, et pour les analyses, le laboratoire qui les a faites. */
export interface DetailSynchro {
  date: string;
  laboratoireId?: string;
}

/**
 * La date de la dernière visite de bilan sanitaire de l'année (pour la Santé du troupeau), et la date et le laboratoire de la dernière analyse de
 * l'année, du lait ou d'un produit (pour les analyses). Rien quand la démarche n'a pas de données cette année.
 */
export function detailSynchro(donnees: {
  visites: VisiteVeterinaire[];
  controles: Controle[];
  analysesProduits: AnalyseProduit[];
  annee: number;
}): Partial<Record<string, DetailSynchro>> {
  const cetteAnnee = (date: string) => date.startsWith(String(donnees.annee));
  const bilans = donnees.visites.filter((v) => estBilanSanitaire(v) && cetteAnnee(v.date)).sort((a, b) => b.date.localeCompare(a.date));
  const analyses: DetailSynchro[] = [
    ...donnees.controles
      .filter((c) => c.famille === FAMILLE_CONTROLE.ANALYSE && cetteAnnee(c.date))
      .map((c) => ({ date: c.date, laboratoireId: c.laboratoireId })),
    ...donnees.analysesProduits
      .filter((a) => cetteAnnee(a.date))
      .map((a) => ({ date: a.date, laboratoireId: a.laboratoireId })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return {
    [ETAPE_ATELIER.SANTE_TROUPEAU]: bilans[0] ? { date: bilans[0].date } : undefined,
    [ETAPE_ATELIER.ANALYSES]: analyses[0],
  };
}
