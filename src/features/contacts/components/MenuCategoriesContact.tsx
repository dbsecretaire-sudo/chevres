import { useState } from 'react';
import { Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { OptionsModal } from '@/shared/components/OptionsModal';
import { ROUTES } from '@/shared/constants/routes';
import { colors } from '@/shared/theme/colors';

/**
 * La roue du titre des contacts : elle réunit les réglages des catégories de contact, celles des recettes (clients) et celles des dépenses
 * (fournisseurs).
 */
export function MenuCategoriesContact() {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOuvert(true)}
        accessibilityRole="button"
        accessibilityLabel="Réglages des contacts"
        hitSlop={8}
        style={{ paddingHorizontal: 12 }}
      >
        <Ionicons name="settings-outline" size={22} color={colors.blanc} />
      </Pressable>
      <OptionsModal
        visible={ouvert}
        onClose={() => setOuvert(false)}
        title="Catégories de contact"
        options={[
          {
            label: 'Catégories de contact (recettes)',
            icon: 'pricetag-outline',
            onPress: () => {
              setOuvert(false);
              router.push(ROUTES.ORGANISATION_CATEGORIES_CLIENT as never);
            },
          },
          {
            label: 'Catégories de contact (dépenses)',
            icon: 'pricetag-outline',
            onPress: () => {
              setOuvert(false);
              router.push(ROUTES.ORGANISATION_CATEGORIES_TIERS as never);
            },
          },
        ]}
      />
    </>
  );
}
