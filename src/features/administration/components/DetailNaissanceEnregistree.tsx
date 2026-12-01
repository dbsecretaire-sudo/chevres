import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import type { Chevre } from '@/features/cheptel/types';
import { SEXE } from '@/shared/constants/cheptel';
import { formatDateFR } from '@/shared/utils/dates';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';

/**
 * Le détail des naissances déjà enregistrées d'une mère, à la date de l'alerte : chaque petit avec sa boucle, sa date et son sexe.
 */
export function DetailNaissanceEnregistree({
  mere,
  naissances,
  onFermer,
}: {
  mere: string;
  naissances: Chevre[];
  onFermer: () => void;
}) {
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 16 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 16, maxHeight: '85%', gap: 10 }}>
          <Text style={{ fontWeight: '800', fontSize: 16, color: colors.text }}>Naissance enregistrée</Text>
          <Text style={commonStyles.muted}>Mère : {mere}</Text>
          <ScrollView>
            <View style={{ gap: 12 }}>
              {naissances.length === 0 ? (
                <Text style={{ color: colors.text }}>Aucune naissance enregistrée à cette date.</Text>
              ) : (
                naissances.map((petit) => (
                  <View key={petit.id} style={{ gap: 4 }}>
                    <Text style={{ fontWeight: '700', color: colors.text }}>
                      {petit.numeroBoucle ? `Boucle : ${petit.numeroBoucle}` : 'Sans boucle'}
                    </Text>
                    <Text style={{ color: colors.text }}>Date de naissance : {formatDateFR(petit.dateNaissance)}</Text>
                    <Text style={{ color: colors.text }}>Sexe : {petit.sexe === SEXE.MALE ? 'Mâle' : 'Femelle'}</Text>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            onPress={onFermer}
            style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.primary, alignSelf: 'flex-end' }}
          >
            <Text style={{ color: colors.blanc, fontWeight: '700' }}>Fermer</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
