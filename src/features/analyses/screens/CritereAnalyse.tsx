import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/shared/components/Button';
import { FormField } from '@/shared/components/FormField';
import { Screen } from '@/shared/components/Screen';
import { criteresDeLExploitation, produitAnalyse, sansCritere } from '@/features/analyses/services/analysesProduits';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { CritereAnalysePersonnalise } from '@/features/settings/settings';
import { retournerALaPageDAvant } from '@/shared/navigation/retourAvant';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { generateId } from '@/shared/utils/id';

const T = TEXTES.analysesProduits.criteres;

/**
 * Un critère d'analyse qu'on crée soi-même : son nom, un résultat décimal, et le grade oui ou non. Avec grade, chaque analyse se note A, B ou C pour
 * ce critère (comme pour le lait). Un critère déjà créé s'ouvre par son identifiant (`?id=`) pour être modifié ou retiré.
 */
export default function CritereAnalyse() {
  const router = useRouter();
  const { produit: demande, id } = useLocalSearchParams<{ produit?: string; id?: string }>();
  const produit = produitAnalyse(demande);
  const { settings, patchSettings } = useAppSettings();
  const infos = settings.exploitation;
  const existant = id ? infos?.criteresPersonnalises?.[produit]?.find((c) => c.id === id) : undefined;

  const [nom, setNom] = useState(existant?.nom ?? '');
  const [note, setNote] = useState(existant?.note ?? false);

  const enregistrer = async () => {
    if (!nom.trim()) {
      Alert.alert(T.nomRequis);
      return;
    }
    const critere: CritereAnalysePersonnalise = { id: existant?.id ?? generateId(), nom: nom.trim(), note };
    const liste = infos?.criteresPersonnalises?.[produit] ?? [];
    // Un critère créé s'ajoute à ceux que le produit analyse ; un critère modifié garde sa place.
    const suivants = existant ? liste.map((c) => (c.id === critere.id ? critere : c)) : [...liste, critere];
    const choisis = existant
      ? infos?.criteresAnalyses?.[produit]
      : [...criteresDeLExploitation(produit, infos).map((p) => p.id), critere.id];
    await patchSettings({
      exploitation: {
        ...infos,
        criteresPersonnalises: { ...infos?.criteresPersonnalises, [produit]: suivants },
        criteresAnalyses: { ...infos?.criteresAnalyses, [produit]: choisis },
      },
    });
    retournerALaPageDAvant(router);
  };

  const supprimer = () => {
    if (!existant) return;
    Alert.alert(T.supprimerQuestion, T.supprimerMessage, [
      { text: TEXTES.commun.general.annuler, style: 'cancel' },
      {
        text: T.supprimerCritere,
        style: 'destructive',
        onPress: async () => {
          await patchSettings({ exploitation: { ...infos, ...sansCritere(infos, produit, existant.id) } });
          retournerALaPageDAvant(router);
        },
      },
    ]);
  };

  return (
    <Screen>
      <FormField label={T.nomLibelle} value={nom} onChangeText={setNom} placeholder={T.nomExemple} />
      <Text style={commonStyles.note}>{T.personnalise}</Text>
      <Pressable
        onPress={() => setNote(!note)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: note }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
      >
        <Ionicons name={note ? 'checkbox' : 'square-outline'} size={24} color={note ? colors.primary : colors.textMuted} />
        <Text style={commonStyles.valueText}>{T.noter}</Text>
      </Pressable>
      <Text style={commonStyles.note}>{note ? T.aideGrade : T.sansGrade}</Text>
      <View style={commonStyles.gap10}>
        <Button label={T.enregistrer} onPress={enregistrer} />
        {existant ? <Button variant="danger" label={T.supprimerCritere} onPress={supprimer} /> : null}
      </View>
    </Screen>
  );
}
