import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Fab } from '@/shared/components/Fab';
import { BlocLignes } from '@/shared/components/BlocListe';
import { ListRow } from '@/shared/components/ListRow';
import { PucesDefilantes } from '@/shared/components/PucesDefilantes';
import { Screen } from '@/shared/components/Screen';
import { MenuDePage } from '@/features/cheptel/components/MenuDePage';
import {
  analysesDuProduit,
  criteresDeLExploitation,
  evaluer,
  VERDICT_PAR_GRADE,
  joursDepuis,
  produitAnalyse,
  verdictDeLAnalyse,
  type ParametreAnalyse,
  type Verdict,
} from '@/features/analyses/services/analysesProduits';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { AnalyseProduit, ProduitAnalyse, ResultatParametre } from '@/features/settings/settings';
import { ROUTES } from '@/shared/constants/routes';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR, todayISO } from '@/shared/utils/dates';

const T = TEXTES.analysesProduits;

/** Les onglets du registre d'un produit : ses analyses, leur résumé, et ses contrôles (comme Qualité du lait). */
type Onglet = 'analyses' | 'resume' | 'controles';
const ONGLETS: Onglet[] = ['analyses', 'resume', 'controles'];

/** La couleur et l'icône de chaque jugement. */
const APPARENCE: Record<Verdict, { icone: keyof typeof Ionicons.glyphMap; couleur: string }> = {
  conforme: { icone: 'checkmark-circle', couleur: colors.success },
  surveiller: { icone: 'alert-circle', couleur: '#C98A2B' },
  non_conforme: { icone: 'close-circle', couleur: colors.danger },
};

/** Un résultat tel qu'on le lit : absence, présence, ou un nombre d'UFC/g. */
function valeurDe(resultat: ResultatParametre): string {
  if (resultat === 'absence') return T.absence;
  if (resultat === 'presence') return T.presence;
  return `${resultat.toLocaleString('fr-FR')} ${T.ufc}`;
}

/** Le dernier résultat saisi pour un critère, dans la plus récente des analyses qui le notent (`analyses` est déjà du plus récent au plus ancien). */
function dernierResultat(analyses: AnalyseProduit[], parametre: ParametreAnalyse) {
  for (const analyse of analyses) {
    const resultat = analyse.resultats[parametre.id];
    if (resultat !== undefined) return { analyse, resultat };
  }
  return undefined;
}

/**
 * Le registre d'un produit fini (fromage, charcuterie, plat, savon) : trois onglets. Analyses : les autocontrôles, de la plus récente à la
 * plus ancienne, avec leur jugement ; « + » en ajoute une. Résumé : les jugements et le dernier résultat de chaque critère suivi. Contrôles :
 * les contrôles de ce produit, avec leur compte rendu. La roue du titre mène à la page des critères (à ajouter ou retirer).
 */
export default function ListeAnalysesProduit() {
  const router = useRouter();
  const { produit: demande } = useLocalSearchParams<{ produit?: string }>();
  const produit: ProduitAnalyse = produitAnalyse(demande);
  /** Les pages ouvertes d'ici (critères, contrôle) reviennent à ce registre, par le bouton retour. */
  const avecRetour = (adresse: string) =>
    `${adresse}${adresse.includes('?') ? '&' : '?'}retour=${encodeURIComponent(ROUTES.analysesProduit(produit))}`;
  const { settings } = useAppSettings();
  const [onglet, setOnglet] = useState<Onglet>('analyses');

  const analyses = analysesDuProduit(settings.exploitation?.analysesProduits, produit);
  const derniere = analyses[0];
  const criteres = criteresDeLExploitation(produit, settings.exploitation);
  const controles = [...(settings.exploitation?.controlesProduits?.[produit] ?? [])].sort((a, b) => b.date.localeCompare(a.date));

  /** Le compte des jugements des analyses : celles sans jugement sont « à lire ». */
  const decompte = { conforme: 0, surveiller: 0, non_conforme: 0, aLire: 0 };
  for (const analyse of analyses) {
    const verdict = verdictDeLAnalyse(analyse, criteres);
    if (verdict) decompte[verdict] += 1;
    else decompte.aLire += 1;
  }

  return (
    <Screen scroll={false}>
      {/* La roue du titre : la page des critères d'analyse du produit, à ajouter ou retirer. */}
      <Stack.Screen
        options={{
          headerRight: () => (
            <MenuDePage
              titre={T.produits[produit].titre}
              options={[
                {
                  label: T.criteres.personnaliser,
                  icon: 'options-outline',
                  onPress: () => router.push(avecRetour(ROUTES.criteresAnalyses(produit)) as never),
                },
              ]}
            />
          ),
        }}
      />
      <PucesDefilantes<Onglet> puces={ONGLETS.map((valeur) => ({ valeur, label: T.onglets[valeur] }))} valeur={onglet} onChoisir={setOnglet} />

      {/* Le contenu défile ; le bouton « + » reste en bas à droite, hors de la liste. */}
      <ScrollView contentContainerStyle={commonStyles.listeAvecFab}>
      {onglet === 'analyses' ? (
        <>
          <Text style={commonStyles.note}>{T.reperes[produit]}</Text>
          <Text style={commonStyles.note}>{T.frequenceAide}</Text>
          {derniere ? (
            <Text style={commonStyles.lineBold}>
              {T.derniere(formatDateFR(derniere.date), Math.max(0, joursDepuis(derniere.date, todayISO())))}
            </Text>
          ) : (
            <Text style={commonStyles.mutedItalic}>{T.aucuneAnalyse}</Text>
          )}
          <BlocLignes>
            {analyses.map((a) => {
              const verdict = verdictDeLAnalyse(a, criteres);
              const apparence = verdict ? APPARENCE[verdict] : undefined;
              return (
                <ListRow
                  key={a.id}
                  title={[formatDateFR(a.date), a.echantillon].filter(Boolean).join(' · ')}
                  subtitle={[verdict ? T.verdicts[verdict] : T.sansVerdict, a.lot ? `lot ${a.lot}` : undefined, a.numeroRapport ? `rapport ${a.numeroRapport}` : undefined]
                    .filter(Boolean)
                    .join(' · ')}
                  trailing={
                    apparence ? (
                      <View>
                        <Ionicons name={apparence.icone} size={26} color={apparence.couleur} />
                      </View>
                    ) : undefined
                  }
                  onPress={() => router.push(avecRetour(ROUTES.analyseProduit(produit, a.id)) as never)}
                />
              );
            })}
          </BlocLignes>
        </>
      ) : null}

      {onglet === 'resume' ? (
        <>
          {analyses.length === 0 ? (
            <Text style={commonStyles.mutedItalic}>{T.resume.aucuneAnalyse}</Text>
          ) : (
            <>
              <Text style={commonStyles.lineBold}>{T.resume.total(analyses.length)}</Text>
              <Text style={commonStyles.note}>
                {T.resume.jugements(decompte.conforme, decompte.surveiller, decompte.non_conforme, decompte.aLire)}
              </Text>
              {derniere ? (
                <Text style={commonStyles.note}>
                  {T.derniere(formatDateFR(derniere.date), Math.max(0, joursDepuis(derniere.date, todayISO())))}
                </Text>
              ) : null}
            </>
          )}
          <Text style={commonStyles.lineBold}>{T.resume.parCritere}</Text>
          {criteres.length === 0 ? (
            <Text style={commonStyles.mutedItalic}>{T.resume.sansCritere}</Text>
          ) : (
            <BlocLignes>
              {criteres.map((p) => {
                const dernier = dernierResultat(analyses, p);
                // Un critère noté se lit sur son grade, le plus récent ; les autres, sur leur dernier résultat.
                const avecLettre = p.grade ? analyses.find((a) => a.grades?.[p.id]) : undefined;
                const lettre = avecLettre?.grades?.[p.id];
                const dateDuCritere = (dernier?.analyse ?? avecLettre)?.date;
                const verdict = p.grade
                  ? lettre
                    ? VERDICT_PAR_GRADE[lettre]
                    : undefined
                  : dernier
                    ? evaluer(p, dernier.resultat)
                    : undefined;
                const apparence = verdict ? APPARENCE[verdict] : undefined;
                return (
                  <ListRow
                    key={p.id}
                    title={p.nom ?? T.parametres[p.id]?.nom ?? p.id}
                    subtitle={[dernier ? valeurDe(dernier.resultat) : undefined, lettre ? `grade ${lettre}` : undefined, dateDuCritere ? T.resume.le(formatDateFR(dateDuCritere)) : undefined].filter(Boolean).join(' · ') || T.resume.aucunResultat}
                    trailing={apparence ? <Ionicons name={apparence.icone} size={26} color={apparence.couleur} /> : undefined}
                  />
                );
              })}
            </BlocLignes>
          )}
        </>
      ) : null}

      {onglet === 'controles' ? (
        <>
          <Text style={commonStyles.note}>{T.controles.aide}</Text>
          {controles.length === 0 ? (
            <Text style={commonStyles.mutedItalic}>{T.controles.aucun}</Text>
          ) : (
            <BlocLignes>
              {controles.map((c) => (
                <ListRow
                  key={c.id}
                  title={c.type}
                  subtitle={[formatDateFR(c.date), c.organisme, c.resultat].filter(Boolean).join(' · ')}
                  onPress={() => router.push(avecRetour(ROUTES.controleProduit(produit, c.id)) as never)}
                />
              ))}
            </BlocLignes>
          )}
        </>
      ) : null}

      </ScrollView>
      {/* Le résumé n'a rien à ajouter : pas de bouton « + ». */}
      {onglet === 'resume' ? null : (
        <Fab
          options={[
            onglet === 'analyses'
              ? { label: T.nouvelle, icon: 'add-circle', onPress: () => router.push(avecRetour(ROUTES.analyseProduit(produit)) as never) }
              : { label: T.controles.nouveau, icon: 'add-circle', onPress: () => router.push(avecRetour(ROUTES.controleProduit(produit)) as never) },
          ]}
        />
      )}
    </Screen>
  );
}
