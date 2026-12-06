import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { filtrerTroupeau, type FiltreCheptel } from '@/features/berger/services/cheptelSimple';
import { FiltresCheptel } from '@/features/cheptel/components/FiltresCheptel';
import { BlocListe, separationBloc } from '@/shared/components/BlocListe';
import { useListeCheptel } from '@/features/cheptel/hooks/useListeCheptel';
import { chargerDerniereMiseBasParMere } from '@/features/cheptel/repository/chevres';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { DERNIER_MOIS_PREMIER_SEMESTRE, SEXE } from '@/shared/constants/cheptel';
import { ROUTES } from '@/shared/constants/routes';
import { useOuvrir } from '@/shared/navigation/useOuvrir';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';
import { LABEL_SEXE } from '@/shared/textes/libelles';
import { formatDateFR, todayISO } from '@/shared/utils/dates';

const T = TEXTES.roles.berger;

/** Le jaune de l'étiquette de boucle, comme sur la maquette. */
const JAUNE_BOUCLE = '#E8C547';

const FILTRES: { cle: FiltreCheptel; libelle: string }[] = [
  { cle: 'toutes', libelle: T.cheptelFiltreToutes },
  { cle: 'femelles', libelle: T.cheptelFiltreFemelles },
  { cle: 'males', libelle: T.cheptelFiltreMales },
  { cle: 'chevrettes', libelle: T.cheptelFiltreChevrettes },
];

/** La dernière mise bas d'une mère, en une ligne : « 2e semestre (2026) - 28/11/2026 ». */
function libelleDerniereMiseBas(date: string): string {
  const premier = Number(date.slice(5, 7)) <= DERNIER_MOIS_PREMIER_SEMESTRE;
  return `${TEXTES.cheptel.bilanAnnuel.semestre(premier, Number(date.slice(0, 4)))} - ${formatDateFR(date)}`;
}

/**
 * La liste du troupeau, comme sur la maquette : le compteur (les vivantes et les nées de l'année) en vert, la recherche par boucle, les filtres en pastilles,
 * puis une ligne par animal, la boucle sur une étiquette jaune. Un appui ouvre la fiche de l'animal.
 */
export function ListeTroupeau() {
  // L'espèce active : la liste se relit quand elle change.
  const { espece } = useEtablissement();
  const ouvrir = useOuvrir();
  // La recherche et les filtres avancés (statut, catégorie, tri), comme sur Windows ; les pastilles de la maquette s'y ajoutent.
  const liste = useListeCheptel();
  const [filtre, setFiltre] = useState<FiltreCheptel>('toutes');
  // La date de la dernière mise bas de chaque mère (toutes années, petits morts ou vendus compris).
  const [derniere, setDerniere] = useState<Record<string, string>>({});
  useFocusEffect(
    useCallback(() => {
      chargerDerniereMiseBasParMere()
        .then(setDerniere)
        .catch(() => undefined);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- l'espèce change ce que la liste renvoie : on relit alors le troupeau
    }, [espece]),
  );

  const aujourdhui = todayISO();
  const animaux = useMemo(() => filtrerTroupeau(liste.filtrees, filtre, aujourdhui), [liste.filtrees, filtre, aujourdhui]);
  // Le nombre d'animaux de chaque pastille, entre parenthèses (il suit les filtres avancés).
  const nombreParFiltre = useMemo(
    () =>
      Object.fromEntries(
        FILTRES.map((f) => [f.cle, filtrerTroupeau(liste.filtrees, f.cle, aujourdhui).length]),
      ) as Record<FiltreCheptel, number>,
    [liste.filtrees, aujourdhui],
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} style={{ backgroundColor: colors.background }}>
      {/* La recherche, puis les pastilles : un espace serré entre les deux. */}
      <View style={{ gap: 8 }}>
      <FiltresCheptel e={liste} sansResultat />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {FILTRES.map((f) => {
          const actif = filtre === f.cle;
          return (
            <Pressable
              key={f.cle}
              accessibilityRole="button"
              accessibilityState={{ selected: actif }}
              onPress={() => setFiltre(f.cle)}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 14,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: actif ? colors.primary : colors.border,
                backgroundColor: actif ? colors.primary : colors.surface,
              }}
            >
              <Text style={{ fontWeight: '600', color: actif ? colors.blanc : colors.text }}>
                {`${f.libelle} (${nombreParFiltre[f.cle]})`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      </View>
      {/* Les animaux forment un seul bloc blanc, sans espace entre les lignes : un fin trait les sépare. */}
      <BlocListe>
      {animaux.map((a, i) => (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          onPress={() => ouvrir(ROUTES.ficheChevre(a.id))}
          style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }, i > 0 && separationBloc]}
        >
          <View style={{ backgroundColor: JAUNE_BOUCLE, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ fontWeight: '800', color: colors.text }}>{a.numeroBoucle || '—'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            {/* Ligne 1 : le sexe et la date de naissance. Ligne 2 (une mère) : le semestre et la date de sa dernière mise bas. */}
            <Text style={{ color: colors.textMuted }}>
              {`${LABEL_SEXE[a.sexe]}${a.dateNaissance ? ` - ${formatDateFR(a.dateNaissance)}` : ''}`}
            </Text>
            {a.sexe === SEXE.FEMELLE && a.numeroBoucle && derniere[a.numeroBoucle] ? (
              <Text style={{ color: colors.textMuted }}>{libelleDerniereMiseBas(derniere[a.numeroBoucle])}</Text>
            ) : null}
          </View>
        </Pressable>
      ))}
      </BlocListe>
      {animaux.length === 0 ?<Text style={{ color: colors.textMuted, textAlign: 'center' }}>{T.cheptelAucun}</Text> : null}
    </ScrollView>
  );
}
