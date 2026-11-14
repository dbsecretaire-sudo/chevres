import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Fab } from '@/shared/components/Fab';
import { BlocLignes } from '@/shared/components/BlocListe';
import { ListRow } from '@/shared/components/ListRow';
import { Screen } from '@/shared/components/Screen';
import { SelectModalMultiple } from '@/shared/components/SelectModalMultiple';
import {
  PARAMETRES,
  criteresDeLExploitation,
  produitAnalyse,
  sansCritere,
  type ParametreAnalyse,
} from '@/features/analyses/services/analysesProduits';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { ProduitAnalyse } from '@/features/settings/settings';
import { ROUTES } from '@/shared/constants/routes';
import { useAdresseCourante } from '@/shared/hooks/useAdresseCourante';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.analysesProduits;

/**
 * Les critères d'analyse d'un produit : ceux que son registre note. On en ajoute un de la liste des germes, ou on en crée un (son nom, un résultat
 * décimal, un grade oui ou non) ; on modifie un critère créé (un appui sur sa ligne) ; on retire l'un ou l'autre avec sa corbeille. Ce qu'on retire
 * n'efface pas les résultats déjà saisis.
 */
export default function CriteresAnalyses() {
  const router = useRouter();
  const { produit: demande } = useLocalSearchParams<{ produit?: string }>();
  const produit: ProduitAnalyse = produitAnalyse(demande);
  const { settings, patchSettings } = useAppSettings();
  const infos = settings.exploitation;
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  /** Cette page (avec son retour) : la page d'un critère y revient à l'enregistrement. */
  const ici = useAdresseCourante();
  const avecRetour = (adresse: string) => `${adresse}${adresse.includes('?') ? '&' : '?'}retour=${encodeURIComponent(ici)}`;

  const choisis = criteresDeLExploitation(produit, infos);
  const disponibles = PARAMETRES[produit].filter((p) => !choisis.some((c) => c.id === p.id));
  const nomDe = (p: ParametreAnalyse) => p.nom ?? T.parametres[p.id]?.nom ?? p.id;

  const retirer = (p: ParametreAnalyse) => {
    Alert.alert(T.criteres.supprimerQuestion, T.criteres.supprimerMessage, [
      { text: TEXTES.commun.general.annuler, style: 'cancel' },
      {
        text: T.criteres.supprimer,
        style: 'destructive',
        onPress: () => patchSettings({ exploitation: { ...infos, ...sansCritere(infos, produit, p.id) } }),
      },
    ]);
  };

  /** Ajoute des germes de la liste à ceux que le produit analyse. */
  const ajouterDeLaListe = (ids: string[]) =>
    patchSettings({
      exploitation: { ...infos, criteresAnalyses: { ...infos?.criteresAnalyses, [produit]: [...choisis.map((c) => c.id), ...ids] } },
    });

  return (
    <Screen scroll={false}>
      {/* La liste défile ; le « + » reste en bas à droite, hors de la liste (comme sur Qualité du lait). */}
      <ScrollView contentContainerStyle={commonStyles.listeAvecFab}>
        <Text style={commonStyles.note}>{T.criteres.aide}</Text>
        {choisis.length === 0 ? (
          <Text style={commonStyles.mutedItalic}>{T.criteres.aucun}</Text>
        ) : (
          <BlocLignes>
            {choisis.map((p) => {
              const personnalise = p.nom !== undefined;
              const seuils = p.m !== undefined && p.M !== undefined ? T.seuils(p.m, p.M) : undefined;
              const sousTitre = personnalise
                ? p.grade
                  ? T.criteres.avecGrade
                  : T.criteres.personnalise
                : (seuils ?? T.parametres[p.id]?.critere ?? '');
              return (
                <ListRow
                  key={p.id}
                  title={nomDe(p)}
                  subtitle={sousTitre}
                  onPress={() => {
                    if (personnalise) router.push(avecRetour(ROUTES.critereAnalyse(produit, p.id)) as never);
                  }}
                  trailing={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                      {/* Un critère créé se modifie : son crayon (ou un appui sur la ligne) ouvre sa fiche. */}
                      {personnalise ? <Ionicons name="create-outline" size={22} color={colors.primary} /> : null}
                      <Pressable onPress={() => retirer(p)} hitSlop={8} accessibilityLabel={T.criteres.supprimer}>
                        <Ionicons name="trash-outline" size={22} color={colors.danger} />
                      </Pressable>
                    </View>
                  }
                />
              );
            })}
          </BlocLignes>
        )}
      </ScrollView>
      <Fab
        options={[
          {
            label: T.criteres.nouveau,
            icon: 'create-outline',
            onPress: () => router.push(avecRetour(ROUTES.critereAnalyse(produit)) as never),
          },
          { label: T.criteres.depuisLaListe, icon: 'list-outline', onPress: () => setAjoutOuvert(true) },
        ]}
      />
      <SelectModalMultiple
        visible={ajoutOuvert}
        titre={T.criteres.depuisLaListe}
        options={disponibles.map((p) => ({ value: p.id, label: nomDe(p) }))}
        libelleValider={(n) => T.criteres.valider(n)}
        onValider={(ids) => ajouterDeLaListe(ids)}
        onClose={() => setAjoutOuvert(false)}
      />
    </Screen>
  );
}
