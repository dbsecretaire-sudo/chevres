import { Stack, useLocalSearchParams } from 'expo-router';
import StockLots from '@/features/stock/screens/StockLots';
import { LABEL_ACTIVITE_ANNEXE } from '@/shared/constants/stock';

/**
 * Une activité annexe du stock : ses articles, toutes catégories confondues, avec les mêmes actions que dans une catégorie (modifier, historique,
 * entrée ou sortie, supprimer). On n'y ajoute pas d'article : on l'ajoute dans sa catégorie, puis on le range dans l'activité.
 */
export default function StockActiviteAnnexe() {
  const { activite } = useLocalSearchParams<{ activite?: string }>();
  const cle = activite ?? '';
  return (
    <>
      <Stack.Screen options={{ title: LABEL_ACTIVITE_ANNEXE[cle] ?? 'Activité annexe' }} />
      <StockLots activite={cle} />
    </>
  );
}
