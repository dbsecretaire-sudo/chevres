import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { DateField } from '@/shared/components/DateField';
import { Button } from '@/shared/components/Button';
import type { Chevre } from '@/features/cheptel/types';
import {
  annulerEnvoiALAbattoir,
  annulerEnvoiALaVente,
  envoyerALAbattoir,
  envoyerALaVente,
} from '@/features/berger/services/mouvement';
import { dateDuJour } from '@/features/berger/services/soin';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.roles.berger;

/** Les sorties faites depuis le mode normal : l'abattoir, ou la vente. Le document de circulation se complète en mode avancé. */
type Mouvement = 'abattoir' | 'vente';

interface Props {
  animal: Chevre;
  /** Enregistré : l'écran de confirmation, avec de quoi annuler. */
  onFait: (titre: string, detail: string, annuler: () => Promise<void>) => void;
}

/** La sortie d'une chèvre : l'envoi à l'abattoir ou la vente, à une date. Rien d'autre : le reste se fait en mode avancé. */
export function MouvementSimple({ animal, onFait }: Props) {
  const [mouvement, setMouvement] = useState<Mouvement | undefined>(undefined);
  const [date, setDate] = useState(dateDuJour());
  const [enCours, setEnCours] = useState(false);
  const boucle = (animal.numeroBoucle ?? '').trim();

  const valider = async () => {
    if (!mouvement) return;
    setEnCours(true);
    try {
      if (mouvement === 'abattoir') {
        await envoyerALAbattoir(animal, date);
        onFait(T.abattoirFait, T.abattoirDetail(boucle), () => annulerEnvoiALAbattoir(animal, date));
      } else {
        await envoyerALaVente(animal, date);
        onFait(T.venteSortieFaite, T.venteSortieDetail(boucle), () => annulerEnvoiALaVente(animal));
      }
    } catch (erreur) {
      Alert.alert(T.erreur, erreur instanceof Error ? erreur.message : String(erreur));
    } finally {
      setEnCours(false);
    }
  };

  const choix: { valeur: Mouvement; libelle: string }[] = [
    { valeur: 'abattoir', libelle: T.mouvementAbattoir },
    { valeur: 'vente', libelle: T.mouvementVente },
  ];

  return (
    <View style={[commonStyles.flex1, { gap: 20, alignItems: 'center' }]}>
      <Text style={[commonStyles.cardTitle, { textAlign: 'center' }]}>{T.mouvementType}</Text>
      <View style={[commonStyles.row, { justifyContent: 'center' }]}>
        {choix.map(({ valeur, libelle }) => (
          <Pressable
            key={valeur}
            accessibilityRole="button"
            onPress={() => setMouvement(valeur)}
            style={[commonStyles.chip, valeur === mouvement && { backgroundColor: colors.primary }]}
          >
            <Text style={[{ fontWeight: '600', color: colors.text }, valeur === mouvement && commonStyles.textWhite]}>{libelle}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ alignSelf: 'stretch' }}>
        <DateField label={T.mouvementDate} value={date} onChange={setDate} centre />
      </View>

      <Button
        label={T.mouvementValider}
        onPress={valider}
        loading={enCours}
        disabled={!mouvement}
        style={{ alignSelf: 'center', minWidth: 260 }}
      />
    </View>
  );
}
