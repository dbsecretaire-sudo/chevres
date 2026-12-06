import { ScrollView, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Card } from '@/shared/components/Card';
import { TuileMaquette } from '@/shared/components/TuileMaquette';
import type { Chevre } from '@/features/cheptel/types';
import { SEXE } from '@/shared/constants/cheptel';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { styles as stylesRoles } from '@/shared/styles/roles/Roles.styles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR } from '@/shared/utils/dates';

const T = TEXTES.roles.berger;

interface Props {
  animal: Chevre;
  onSoin: () => void;
  onNaissance: () => void;
  onDeces: () => void;
}

/** La fiche d'une chèvre : sa boucle, son sexe, sa naissance et sa mère, son entrée, et ce qu'on peut faire avec elle. */
export function FicheAnimalSimple({ animal, onSoin, onNaissance, onDeces }: Props) {
  const boucle = (animal.numeroBoucle ?? '').trim();
  return (
    <ScrollView contentContainerStyle={commonStyles.gap10}>
      <Card>
        <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>{boucle || T.ficheSansBoucle}</Text>
        <Text style={commonStyles.muted}>{T.ficheSexe(animal.sexe === SEXE.FEMELLE)}</Text>
        {animal.dateNaissance ? <Text style={commonStyles.line}>{T.ficheNee(formatDateFR(animal.dateNaissance))}</Text> : null}
        {animal.mereNumeroBoucle ? <Text style={commonStyles.line}>{T.ficheMere(animal.mereNumeroBoucle)}</Text> : null}
        {animal.dateEntree ? (
          <Text style={commonStyles.line}>{T.ficheAchetee(formatDateFR(animal.dateEntree), animal.vendeur)}</Text>
        ) : null}
        <Text style={commonStyles.muted}>{T.ficheVivante}</Text>
      </Card>

      <Text style={commonStyles.cardTitle}>{T.ficheActions}</Text>
      {/* Les mêmes tuiles que l'écran Chèvres : la naissance pleine largeur en tête (la plus fréquente), puis soin et décès / départ côte à côte. */}
      <View style={stylesRoles.grille}>
        {animal.sexe === SEXE.FEMELLE ? (
          <TuileMaquette
            variante="simple"
            principale
            large
            grande
            libelle={T.ficheNaissance}
            onPress={onNaissance}
            icone={(c) => <Ionicons name="heart" size={36} color={c} />}
          />
        ) : null}
        <TuileMaquette
          variante="simple"
          libelle={T.soin}
          onPress={onSoin}
          icone={(c) => <Ionicons name="medkit" size={30} color={c} />}
        />
        <TuileMaquette
          variante="simple"
          libelle={T.ficheDeces}
          onPress={onDeces}
          icone={(c) => <MaterialCommunityIcons name="grave-stone" size={30} color={c} />}
        />
      </View>
    </ScrollView>
  );
}
