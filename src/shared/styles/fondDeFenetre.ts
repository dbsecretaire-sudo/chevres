import { Dimensions } from 'react-native';
import { commonStyles } from '@/shared/styles/commonStyles';
import { LARGEUR_MAX } from '@/shared/theme/miseEnPage';

/**
 * Le fond d'une fenêtre (feuille de choix, confirmation, saisie) : la feuille a la largeur de la colonne de l'application (`LARGEUR_MAX`) et reste
 * centrée dans une grande fenêtre (PWA, bureau). Sur un téléphone, elle garde la marge habituelle. Calculé à l'ouverture de la fenêtre.
 */
export function fondDeFenetre() {
  const largeur = Dimensions.get('window').width;
  const marge = Math.max(24, (largeur - LARGEUR_MAX) / 2);
  return { ...commonStyles.backdrop, paddingHorizontal: marge };
}
