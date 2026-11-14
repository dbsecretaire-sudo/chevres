import { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { analysesSansFabrication, fabricationsDuRegistre, PRODUITS_DU_REGISTRE } from '@/features/analyses/services/registreAnalyses';
import { criteresDeLExploitation, type Verdict } from '@/features/analyses/services/analysesProduits';
import { laiterieActive } from '@/features/comptabilite/utils/recettes';
import { MenuDePage } from '@/features/cheptel/components/MenuDePage';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { ProduitAnalyse } from '@/features/settings/settings';
import { lireArchiveStock } from '@/features/stock/repository';
import type { ArchiveStock } from '@/features/stock/types';
import { especeCourante } from '@/shared/dictionnaire/animaux';
import { exporterRegistreAnalysesPdf } from '@/features/export/documents/registreAnalysesPdf';
import { BlocLignes } from '@/shared/components/BlocListe';
import { Fab } from '@/shared/components/Fab';
import { TableauDeDonnees, type ColonneDuTableau } from '@/shared/components/TableauDeDonnees';
import { TuileMaquette } from '@/shared/components/TuileMaquette';
import { useDispositionComptable } from '@/shared/hooks/useDispositionComptable';
import { OptionsModal } from '@/shared/components/OptionsModal';
import { GroupeAccueil } from '@/features/accueil/components/GroupeAccueil';
import { ListRow } from '@/shared/components/ListRow';
import { Screen } from '@/shared/components/Screen';
import { FAMILLE_CONTROLE } from '@/shared/constants/controles';
import { ROUTES } from '@/shared/constants/routes';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR, formatDateShortFR } from '@/shared/utils/dates';

const T = TEXTES.analysesProduits;
const R = T.registre;

/** Une fabrication du registre, telle que la rend `fabricationsDuRegistre`. */
type Fabrication = ReturnType<typeof fabricationsDuRegistre>[number];

/** Les colonnes du tableau d'un produit (poste de comptabilité) : la fabrication, ses lots, ses analyses et le jugement de la dernière. */
const COLONNES: readonly ColonneDuTableau<Fabrication>[] = [
  { cle: 'date', titre: 'Date', poids: 1.1, valeur: (f) => f.date, texte: (f) => formatDateShortFR(f.date) },
  { cle: 'fabrication', titre: 'Fabrication', poids: 2.2, valeur: (f) => f.libelle },
  { cle: 'lots', titre: 'Lots', poids: 2, valeur: (f) => R.lots(f.numeros) },
  { cle: 'analyses', titre: 'Analyses', poids: 1.2, valeur: (f) => f.analyses.length, texte: (f) => (f.analyses.length > 0 ? R.analyses(f.analyses.length) : R.aAnalyser) },
  { cle: 'derniere', titre: 'Dernière analyse', poids: 1.4, valeur: (f) => f.analyses[0]?.date ?? '', texte: (f) => (f.analyses[0] ? formatDateFR(f.analyses[0].date) : '') },
  {
    cle: 'jugement',
    titre: 'Jugement',
    poids: 1.4,
    valeur: (f) => (f.verdict ? T.verdicts[f.verdict] : ''),
    rendu: (f) =>
      f.verdict ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ionicons name={APPARENCE[f.verdict].icone} size={16} color={APPARENCE[f.verdict].couleur} />
          <Text style={{ fontSize: 13, color: colors.text }}>{T.verdicts[f.verdict]}</Text>
        </View>
      ) : (
        <Ionicons name="flask-outline" size={16} color={colors.textMuted} />
      ),
  },
];

/** La couleur et l'icône de chaque jugement. */
const APPARENCE: Record<Verdict, { icone: keyof typeof Ionicons.glyphMap; couleur: string }> = {
  conforme: { icone: 'checkmark-circle', couleur: colors.success },
  surveiller: { icone: 'alert-circle', couleur: '#C98A2B' },
  non_conforme: { icone: 'close-circle', couleur: colors.danger },
};

/**
 * Le registre des analyses de l'atelier. Sur le téléphone : une tuile par catégorie (fromage, charcuterie, plats préparés, savons, lait) ; un appui ouvre
 * la liste des analyses de cette catégorie, où se trouvent le « + » et le détail de chaque analyse. Sur le poste de comptabilité : un tableau des
 * fabrications par produit (les lots nés ensemble, avec leurs analyses et leur jugement). L'impression est dans la roue du titre.
 */
export default function RegistreAnalyses() {
  const router = useRouter();
  const comptable = useDispositionComptable();
  const { settings } = useAppSettings();
  const [archive, setArchive] = useState<ArchiveStock | null>(null);
  const [impression, setImpression] = useState(false);
  const imprimer = (liste: readonly ProduitAnalyse[]) => {
    setImpression(false);
    exporterRegistreAnalysesPdf(liste).catch((e: unknown) => Alert.alert(R.erreurImpression, e instanceof Error ? e.message : ''));
  };
  useFocusEffect(
    useCallback(() => {
      lireArchiveStock()
        .then(setArchive)
        .catch(() => undefined);
    }, []),
  );
  const analyses = settings.exploitation?.analysesProduits;
  // Le fromage et le savon se font avec du lait : seulement pour une espèce laitière.
  const produits = PRODUITS_DU_REGISTRE.filter((p) => (p === 'fromage' || p === 'savon' ? laiterieActive(especeCourante()) : true));

  /** Un appui sur une fabrication : sa dernière analyse, ou une nouvelle déjà rattachée à elle. */
  const ouvrirFabrication = (produit: ProduitAnalyse, f: Fabrication) => {
    const derniere = f.analyses[0];
    router.push((derniere ? ROUTES.analyseProduit(produit, derniere.id) : ROUTES.analyseProduit(produit, undefined, f.id)) as never);
  };

  /** Les fabrications d'un produit. */
  const fabricationsDe = (produit: ProduitAnalyse) =>
    archive ? fabricationsDuRegistre(archive, analyses, produit, criteresDeLExploitation(produit, settings.exploitation)) : [];

  return (
    <Screen>
      {/* La roue du titre : l'impression du registre (un produit, ou tous). */}
      <Stack.Screen
        options={{
          headerRight: () => (
            <MenuDePage
              titre={R.imprimer}
              options={[{ label: R.imprimer, icon: 'print-outline', onPress: () => setImpression(true) }]}
            />
          ),
        }}
      />
      <Text style={commonStyles.note}>{R.intro}</Text>
      {comptable ? (
        <>
          {produits.map((produit: ProduitAnalyse) => {
            const fabrications = fabricationsDe(produit);
            const horsLots = analysesSansFabrication(analyses, produit, fabrications);
            // Le poste de comptabilité : un tableau par produit, et les ajouts dessous (comme « Ajouter au cheptel »).
            return (
              <GroupeAccueil key={produit} titre={T.produits[produit].titre}>
                <TableauDeDonnees
                  integre
                  colonnes={COLONNES}
                  lignes={fabrications}
                  cleDeLaLigne={(fab) => fab.id}
                  tri={{ cle: 'date', decroissant: true }}
                  vide={R.aucuneFabrication}
                  onLigne={(fab) => ouvrirFabrication(produit, fab)}
                />
                <Fab
                  options={[
                    { label: T.nouvelle, icon: 'add', onPress: () => router.push(ROUTES.analyseProduit(produit) as never) },
                    { label: R.toutes(T.produits[produit].nom), icon: 'list', color: colors.text, onPress: () => router.push(ROUTES.analysesProduit(produit) as never) },
                    ...(horsLots.length > 0
                      ? [{ label: R.horsLots(horsLots.length), icon: 'flask-outline' as const, color: colors.text, onPress: () => router.push(ROUTES.analysesProduit(produit) as never) }]
                      : []),
                  ]}
                />
              </GroupeAccueil>
            );
          })}
          <GroupeAccueil titre={R.laitTitre}>
            <BlocLignes>
              <ListRow title={R.laitLien} icone="flask" onPress={() => router.push(ROUTES.santeControles(FAMILLE_CONTROLE.LAITIER) as never)} />
            </BlocLignes>
          </GroupeAccueil>
        </>
      ) : (
        // Le téléphone : une tuile par catégorie ; un appui ouvre sa liste d'analyses (qui porte le « + »).
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {/* Le lait en premier, en vert foncé (la tuile principale) ; puis les produits. */}
          <TuileMaquette
            variante="avance"
            principale
            libelle={R.laitTitre}
            icone={(couleur) => <Ionicons name="water-outline" size={32} color={couleur} />}
            onPress={() => router.push(ROUTES.santeControles(FAMILLE_CONTROLE.LAITIER) as never)}
          />
          {produits.map((produit: ProduitAnalyse) => (
            <TuileMaquette
              key={produit}
              variante="avance"
              libelle={T.produits[produit].tuile}
              icone={(couleur) => <Ionicons name="flask-outline" size={32} color={couleur} />}
              onPress={() => router.push(ROUTES.analysesProduit(produit) as never)}
            />
          ))}
        </View>
      )}
      <OptionsModal
        visible={impression}
        onClose={() => setImpression(false)}
        title={R.imprimerQuoi}
        options={[
          ...produits.map((p) => ({
            label: T.produits[p].titre,
            icon: 'print-outline' as const,
            onPress: () => imprimer([p]),
          })),
          { label: R.imprimerTout, icon: 'documents-outline' as const, onPress: () => imprimer(produits) },
        ]}
      />
    </Screen>
  );
}
