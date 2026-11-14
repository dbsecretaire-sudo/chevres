import { useState } from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OptionsModal, type Option } from '@/shared/components/OptionsModal';
import { colors } from '@/shared/theme/colors';

/** La roue du titre d'une page : ses actions (les mouvements, une impression, un bordereau), dans une fenêtre. */
export function MenuDePage({ titre, options }: { titre: string; options: Option[] }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOuvert(true)}
        accessibilityRole="button"
        accessibilityLabel={`Actions : ${titre}`}
        hitSlop={8}
        style={{ paddingHorizontal: 12 }}
      >
        <Ionicons name="settings-outline" size={22} color={colors.blanc} />
      </Pressable>
      <OptionsModal
        visible={ouvert}
        onClose={() => setOuvert(false)}
        title={titre}
        options={options.map((o) => ({
          ...o,
          onPress: () => {
            setOuvert(false);
            o.onPress();
          },
        }))}
      />
    </>
  );
}
