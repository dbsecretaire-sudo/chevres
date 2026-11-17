import { DOSSIERS_TOURISME } from '@/shared/constants/agritourisme';
import { ETAPES_ATELIER } from '@/shared/constants/cadreAtelier';
import { TEXTES } from '@/shared/textes';

/**
 * Les dossiers des documents d'identification : ceux des démarches du cadre réglementaire de l'atelier, puis ceux de l'accueil du public (le tourisme).
 * Ils existent toujours, et un document se range dans l'un d'eux.
 */
export const DOSSIERS_DU_CADRE: readonly string[] = [...ETAPES_ATELIER, ...DOSSIERS_TOURISME];

/** Le titre d'un dossier : celui de sa démarche (atelier, ou accueil du public pour le tourisme). */
export function titreDuDossierDuCadre(cle: string): string {
  if (DOSSIERS_TOURISME.includes(cle)) {
    const etapes = TEXTES.commercial.agritourisme.accueilPublic.etapes;
    return etapes[cle as keyof typeof etapes].titre;
  }
  const etapes = TEXTES.exploitation.cadreAtelier.etapes;
  return etapes[cle as keyof typeof etapes].titre;
}
