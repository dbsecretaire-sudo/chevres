import { estLieuTiers } from '@/features/accueil/services/lieuxTiers';
import { enteteDuBatiment } from '@/shared/components/EnteteBatiment';
import { TEXTES } from '@/shared/textes';

/** Le titre de la page d'un lieu de la ferme, d'après son identifiant (« animaux », « abattoir »…). */
export function titreDuLieu(lieu: string | undefined): string {
  return estLieuTiers(lieu)
    ? TEXTES.production.lieux[lieu].titre
    : lieu === 'fromagerie'
      ? TEXTES.production.lieux.fromagerie.titre
      : lieu === 'animaux'
        ? TEXTES.production.lieux.cheptel.titre
        : lieu === 'boucles'
          ? TEXTES.production.lieux.documents.liens.boucles.titre
          : TEXTES.production.titre;
}

/** Les options d'une page de lieu (ou d'une fiche ouverte depuis lui) : son titre, et la flèche du bâtiment. */
export const optionsDuLieu = ({ route }: { route: { params?: object } }) => ({
  title: titreDuLieu((route.params as { lieu?: string } | undefined)?.lieu),
  headerLeft: enteteDuBatiment(),
});
