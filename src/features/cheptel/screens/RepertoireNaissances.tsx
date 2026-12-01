import { useCallback, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen } from '@/shared/components/Screen';
import { ListRow } from '@/shared/components/ListRow';
import { BlocLignes, LigneDeBloc } from '@/shared/components/BlocListe';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { formatDateFR, todayISO } from '@/shared/utils/dates';
import { listTousLesAnimauxDeLEspece, resolveChevreIdParBoucle } from '@/features/cheptel/repository/chevres';
import {
  filtrerRepertoire,
  MOIS_REPERTOIRE,
  repertoireDesMeres,
  type MereDuRepertoire,
} from '@/features/cheptel/services/repertoireNaissances';
import { noterOrigine } from '@/shared/navigation/origineRetour';
import { ROUTES } from '@/shared/constants/routes';

/**
 * Le répertoire des naissances, en mode simple : les chèvres qui ont mis bas ces six derniers mois, par numéro de boucle, comme la liste
 * du cheptel. Un appui ouvre la fiche de la chèvre ; sa flèche de retour revient ici.
 */
export default function RepertoireNaissances() {
  const router = useRouter();
  const [meres, setMeres] = useState<MereDuRepertoire[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  /** La recherche : une date, un numéro de boucle, un sexe, un champ de la fiche (tous les mots tapés doivent se trouver). */
  const [recherche, setRecherche] = useState('');

  useFocusEffect(
    useCallback(() => {
      listTousLesAnimauxDeLEspece().then((chevres) => setMeres(repertoireDesMeres(chevres, todayISO())));
    }, []),
  );

  const ouvrir = async (boucle: string) => {
    const id = await resolveChevreIdParBoucle(boucle);
    if (!id) {
      setMessage(`La chèvre n° ${boucle} n’est pas dans le cheptel de cet appareil.`);
      return;
    }
    noterOrigine(ROUTES.FERME_REPERTOIRE_NAISSANCES, ROUTES.ficheChevre(id));
    router.push(ROUTES.ficheChevre(id) as never);
  };

  const affichees = filtrerRepertoire(meres, recherche);
  const petits = affichees.reduce((total, m) => total + m.petits.length, 0);

  return (
    <Screen>
      {message ? <Text style={{ color: colors.danger }}>{message}</Text> : null}
      <View style={{ backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 }}>
        <Text style={{ color: colors.blanc, fontWeight: '700', fontSize: 15 }}>
          {`${affichees.length} chèvre${affichees.length > 1 ? 's' : ''} · ${petits} petit${petits > 1 ? 's' : ''} sur ${MOIS_REPERTOIRE} mois`}
        </Text>
      </View>
      <TextInput
        value={recherche}
        onChangeText={setRecherche}
        placeholder="Date, numéro de boucle, mâle, femelle…"
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={{
          backgroundColor: colors.surface,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.border,
          paddingVertical: 10,
          paddingHorizontal: 12,
          color: colors.text,
        }}
      />
      {meres.length === 0 ? (
        <Text style={commonStyles.muted}>{`Aucune chèvre n’a mis bas ces ${MOIS_REPERTOIRE} derniers mois.`}</Text>
      ) : affichees.length === 0 ? (
        <Text style={commonStyles.muted}>Aucune naissance ne correspond à cette recherche.</Text>
      ) : (
        <BlocLignes>
          {affichees.map((m, index) => (
            <LigneDeBloc key={m.mere} index={index} total={affichees.length}>
              <ListRow
                title={`Boucle ${m.mere}`}
                subtitle={`Dernière mise bas · ${formatDateFR(m.derniereMiseBas)} · ${m.petits.length} petit${m.petits.length > 1 ? 's' : ''}`}
                onPress={() => ouvrir(m.mere)}
              />
            </LigneDeBloc>
          ))}
        </BlocLignes>
      )}
    </Screen>
  );
}
