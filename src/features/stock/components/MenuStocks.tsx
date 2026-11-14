import { useState } from 'react';
import { Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { OptionsModal } from '@/shared/components/OptionsModal';
import { ROUTES } from '@/shared/constants/routes';
import { colors } from '@/shared/theme/colors';

/** La roue du titre des Stocks : la structure des listes et l'historique du stock. */
export function MenuStocks() {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOuvert(true)}
        accessibilityRole="button"
        accessibilityLabel="Réglages des stocks"
        hitSlop={8}
        style={{ paddingHorizontal: 12 }}
      >
        <Ionicons name="settings-outline" size={22} color={colors.blanc} />
      </Pressable>
      <OptionsModal
        visible={ouvert}
        onClose={() => setOuvert(false)}
        title="Stocks"
        options={[
          {
            label: 'Structure des listes',
            icon: 'list-outline',
            onPress: () => {
              setOuvert(false);
              router.push(ROUTES.STOCK_STRUCTURE as never);
            },
          },
          {
            label: 'Historique',
            icon: 'time-outline',
            onPress: () => {
              setOuvert(false);
              router.push(ROUTES.stockHistorique() as never);
            },
          },
        ]}
      />
    </>
  );
}
