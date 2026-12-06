import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { DateField } from '@/shared/components/DateField';
import { Button } from '@/shared/components/Button';
import { ClavierNumerique } from '@/features/berger/components/ClavierNumerique';
import { annulerAchat, enregistrerAchat } from '@/features/berger/services/achat';
import { dateDuJour } from '@/features/berger/services/soin';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { SEXE } from '@/shared/constants/cheptel';
import { commonStyles } from '@/shared/styles/commonStyles';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.roles.berger;

interface Props {
  /** Enregistré : l'écran de confirmation, avec de quoi annuler. */
  onFait: (titre: string, detail: string, annuler: () => Promise<void>) => void;
}

/** Un achat, en mode normal : la boucle, le sexe et la date. L'animal entre au cheptel ; le reste (vendeur, prix) se fait en mode avancé. */
export function AchatSimple({ onFait }: Props) {
  const { espece } = useEtablissement();
  const [boucle, setBoucle] = useState('');
  const [sexe, setSexe] = useState<typeof SEXE.MALE | typeof SEXE.FEMELLE | undefined>(undefined);
  const [date, setDate] = useState(dateDuJour());
  const [enCours, setEnCours] = useState(false);

  const valider = async () => {
    if (!sexe || !boucle.trim()) return;
    setEnCours(true);
    try {
      const ids = await enregistrerAchat({ boucle, sexe, vendeur: '', date, activite: espece });
      onFait(T.achatFait, T.achatDetail(boucle.trim()), () => annulerAchat(ids));
    } catch (erreur) {
      Alert.alert(T.erreur, erreur instanceof Error ? erreur.message : String(erreur));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <View style={[commonStyles.flex1, { gap: 20, alignItems: 'center' }]}>
      <Text style={[commonStyles.cardTitle, { textAlign: 'center' }]}>{T.achatBoucle}</Text>
      <ClavierNumerique valeur={boucle} onChange={setBoucle} />

      <Text style={[commonStyles.cardTitle, { textAlign: 'center' }]}>{T.achatSexe}</Text>
      <View style={[commonStyles.row, { justifyContent: 'center' }]}>
        {[
          { valeur: SEXE.FEMELLE, libelle: T.ficheSexe(true) },
          { valeur: SEXE.MALE, libelle: T.ficheSexe(false) },
        ].map(({ valeur, libelle }) => (
          <Pressable
            key={valeur}
            accessibilityRole="button"
            onPress={() => setSexe(valeur)}
            style={[commonStyles.chip, valeur === sexe && { backgroundColor: colors.primary }]}
          >
            <Text style={[{ fontWeight: '600', color: colors.text }, valeur === sexe && commonStyles.textWhite]}>{libelle}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ alignSelf: 'stretch' }}>
        <DateField label={T.achatDate} value={date} onChange={setDate} centre />
      </View>

      <Button
        label={T.achatValider}
        onPress={valider}
        loading={enCours}
        disabled={!sexe || !boucle.trim()}
        style={{ alignSelf: 'center', minWidth: 260 }}
      />
    </View>
  );
}
