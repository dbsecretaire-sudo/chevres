import { Stack, useLocalSearchParams } from 'expo-router';
import StockLots from '@/features/stock/screens/StockLots';
import { ONGLETS } from '@/features/stock/utils/ongletsStock';

/** Une catégorie du stock, seule sur sa page : ses articles. Le choix de la catégorie est sur la page d'avant (le stock). */
export default function StockCategorie() {
  const { categorie } = useLocalSearchParams<{ categorie?: string }>();
  const cle = categorie ?? '';
  const titre = ONGLETS.find((o) => o.cle === cle)?.titre;
  return (
    <>
      <Stack.Screen options={{ title: titre ?? 'Stock' }} />
      <StockLots categorie={cle} />
    </>
  );
}
