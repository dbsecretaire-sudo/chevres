import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarreHauteFerme } from '@/features/accueil/ferme/BarreHauteFerme';
import { MonCompte, libelleBasculeDeMode } from '@/features/compte/components/MonCompte';
import { useDispositionComptable } from '@/shared/hooks/useDispositionComptable';
import { filDeLaPage, pageDuMenuRetenue, retenirPageDuMenu } from '@/shared/navigation/filAriane';
import { useLibelleDuFil } from '@/shared/navigation/titreDeLaPage';
import { usePositionDansLesMenus } from '@/features/accueil/shell/usePositionDansLesMenus';
import { parentDeLaPage } from '@/features/accueil/navigation/parentDeLaPage';
import { useRetour } from '@/shared/navigation/origineRetour';
import { useRetourAuxTuilesDe } from '@/shared/navigation/retourAuxTuiles';
import { useRole } from '@/features/roles/context/RoleContext';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { TitreAOnglets } from '@/shared/components/TitreAOnglets';
import { ONGLETS_FERME, ongletDeLAdresse } from '@/shared/navigation/ongletsFerme';
import { ROLE } from '@/shared/constants/roles';
import { colors } from '@/shared/theme/colors';
import { colonneCentree } from '@/shared/theme/miseEnPage';
import { afficheBureau } from '@/shared/utils/affichage';

interface ParametresBouton {
  tintColor?: string;
  canGoBack?: boolean;
}

/** Ce que l'en-tête lit des options d'un écran (son titre, ses boutons, la couleur de sa barre) : celles de la navigation, sans en dépendre. */
export interface PropsEnTeteApplication {
  options: {
    title?: string;
    headerStyle?: unknown;
    headerLeft?: (parametres: ParametresBouton) => ReactNode;
    headerRight?: (parametres: ParametresBouton) => ReactNode;
    /** Vrai : le bouton de droite se pose sur la page nu, sans la pastille de la couleur de l'en-tête (un bouton déjà stylé). */
    headerRightSansPastille?: boolean;
    /** Faux : l'écran n'a pas de flèche de retour (une étape d'une saisie, qui revient par son bouton Précédent). */
    headerBackVisible?: boolean;
  };
  /** L'écran ouvert : son nom (« index » : la page d'accueil d'un onglet, qui n'a pas de flèche de retour). */
  route?: { name?: string };
  /** Présent quand l'écran a un écran d'avant dans sa pile. */
  back?: unknown;
  navigation: { goBack: () => void };
}

/**
 * L'en-tête de toutes les pages. Sur le téléphone : la capsule du haut (année, espèce, didacticiel, menus), puis, sans seconde bulle, la ligne du
 * titre de la page avec sa flèche de retour et ses boutons (de la couleur de l'écran : verte, ou bleue pendant un ajout) ; le bandeau de la
 * ferme est en bas (`BarreDuBas`). Sous Windows : le bandeau en haut, et dessous la barre du titre.
 */
export function EnTeteApplication({ options, back, navigation, route }: PropsEnTeteApplication) {
  // La disposition « comptable » a sa barre d'outils au-dessus de tout : l'en-tête ne garde que la flèche, le titre et les boutons de l'écran, sur toute la largeur.
  const comptable = useDispositionComptable();
  const { role, basculerDeMode } = useRole();
  const { peutChangerEtablissement, ouvrirSelecteur } = useEtablissement();
  const router = useRouter();
  // Le fil d'Ariane (« Atelier > Gestion > Réserver > Nouvelle commande ») : chaque étape ramène à sa page.
  const { menus, courante, adresse } = usePositionDansLesMenus();
  // Le retour du titre ouvert de cette page (un groupe de tuiles déroulé), s'il y en a un.
  const retourDuTitre = useRetourAuxTuilesDe(adresse);
  useEffect(() => retenirPageDuMenu(courante), [courante]);
  // L'en-tête n'a plus de barre d'état sous lui : il commence sous l'encoche.
  const { top } = useSafeAreaInsets();
  const parametres: ParametresBouton = { tintColor: colors.blanc, canGoBack: !!back };
  // Pas de flèche de retour ici : sur téléphone elle est dans la barre du bas (BandeauFerme), et le poste de comptabilité (affichage sobre) n'en a pas.
  const droite = options.headerRight ? options.headerRight(parametres) : null;
  const titre = typeof options.title === 'string' ? options.title : '';
  // Sur la Ferme, l'Atelier, le Commerce et les Documents, le titre est la rangée à onglets : la page courante y est en gras.
  const ongletFerme = ongletDeLAdresse(adresse);
  // La page peut donner son propre nom à la dernière étape (la fiche d'un contact : le nom du contact, à la place de « Contact »).
  const nomDeLaPage = useLibelleDuFil(adresse);
  // Le fil d'Ariane remplace le titre, sur le téléphone comme sur le poste de comptabilité.
  const fil = filDeLaPage(menus, courante, pageDuMenuRetenue(), nomDeLaPage || titre);
  // Le fil d'Ariane ne reste que pour le poste de comptabilité et Windows : sur le téléphone, le titre de la page suffit.
  const filAffiche = comptable || afficheBureau() ? fil : [];
  // Le Précédent : la page d'où l'on vient, lue dans une seule règle (parentDeLaPage). Une page racine n'en a pas.
  const {
    lieu,
    retour: retourDeLAppelant,
    famille,
  } = useGlobalSearchParams<{ lieu?: string; retour?: string; famille?: string }>();
  const parent = parentDeLaPage(adresse, lieu, famille);
  // Une page ouverte d'un bouton (la viande, depuis Chèvres) revient d'où l'on a cliqué ; sinon, le Précédent de la page.
  // Une page ouverte depuis une autre (le lot, depuis une vente) revient à celle qui l'a appelée : son adresse est dans `retour`.
  const retourDuTelephone = useRetour(() => {
    if (retourDeLAppelant) router.replace(retourDeLAppelant as never);
    else if (parent) router.replace(parent as never);
    else if (back) navigation.goBack();
    else router.back();
  });
  const couleur = (StyleSheet.flatten(options.headerStyle as StyleProp<ViewStyle>)?.backgroundColor ??
    colors.primary) as string;
  // Le mode normal n'a pas la navigation du mode avancé (capsule, fil d'Ariane) : la page seule, avec un « Retour » en bas.
  // Le mode simple a son propre en-tête (EnteteBerger), qui porte l'avatar du compte.
  if (role === ROLE.BERGER) return null;
  return (
    <View style={styles.fond}>
      {comptable ? null : (
        <View style={[styles.haut, { paddingTop: 12 + top }]}>
          <View style={colonneCentree}>
            {/* L'avatar du compte est à droite de la capsule, sur chaque page. */}
            <View style={styles.ligneHaute}>
              <View style={styles.capsule}>
                <BarreHauteFerme />
              </View>
              <MonCompte
                onChangerDeMode={basculerDeMode}
                libelleChangerDeMode={libelleBasculeDeMode(role)}
                onChangerDEtablissement={peutChangerEtablissement ? ouvrirSelecteur : undefined}
              />
            </View>
          </View>
        </View>
      )}
      {droite || titre || ongletFerme ? (
        // Le titre n'est pas une seconde bulle sous la capsule : le texte est posé sur la page, avec la flèche et les boutons de l'écran dans de
        // petites pastilles de sa couleur (téléphone comme Windows).
        // La colonne centrée (largeur maximale) est un conteneur à part : avec des marges sur elle-même, la flèche collait au bord de la fenêtre.
        <View style={comptable ? undefined : colonneCentree}>
          <View style={[styles.titreLibre, comptable && styles.titreComptable]}>
            {/* Sur le téléphone : une flèche ronde pour revenir, comme sur les maquettes. */}
            {/* La Ferme, l'Atelier, le Commerce et les Documents se parcourent par leurs onglets : pas de flèche de retour. */}
            {!comptable &&
            !afficheBureau() &&
            !ongletFerme &&
            parent !== undefined &&
            options.headerBackVisible !== false ? (
              <Pressable
                onPress={retourDuTelephone}
                accessibilityRole="button"
                accessibilityLabel="Retour"
                style={styles.retour}
              >
                <Ionicons name="chevron-back" size={22} color={colors.text} />
              </Pressable>
            ) : null}
            {/* Un titre ouvert (Comptabilité › Pilotage) : sa flèche se pose à gauche du titre, comme le retour, et referme le titre. */}
            {retourDuTitre &&
            !comptable &&
            !afficheBureau() &&
            !(!ongletFerme && parent !== undefined && options.headerBackVisible !== false) ? (
              <Pressable
                onPress={retourDuTitre}
                accessibilityRole="button"
                accessibilityLabel="Retour"
                style={styles.retour}
              >
                <Ionicons name="chevron-back" size={22} color={colors.text} />
              </Pressable>
            ) : null}
            {/* Un titre long (« Association et coopérative agricole ») passe sur deux lignes plutôt que d'être coupé. */}
            {ongletFerme ? (
              <View style={styles.ongletsFerme}>
                <TitreAOnglets
                  courant={ongletFerme.libelle}
                  onglets={ONGLETS_FERME.map((o) => ({
                    libelle: o.libelle,
                    onPress: o === ongletFerme ? undefined : () => router.push(o.adresse as never),
                  }))}
                />
              </View>
            ) : (
              <Text
                style={[
                  styles.titre,
                  { color: comptable || afficheBureau() ? couleur : colors.text },
                  !comptable && styles.titrePhone,
                ]}
                numberOfLines={comptable ? 2 : 3}
              >
                {filAffiche.length > 1
                  ? filAffiche.map((maillon, i) => (
                      <Text key={`${i}-${maillon.libelle}`}>
                        {i > 0 ? <Text style={styles.separateur}>{' > '}</Text> : null}
                        {maillon.route ? (
                          <Text
                            style={styles.etape}
                            onPress={() => router.push(maillon.route as never)}
                            accessibilityRole="link"
                          >
                            {maillon.libelle}
                          </Text>
                        ) : (
                          maillon.libelle
                        )}
                      </Text>
                    ))
                  : titre}
              </Text>
            )}
            {droite ? (
              options.headerRightSansPastille ? (
                <View style={styles.pastilleBouton}>{droite}</View>
              ) : (
                <View style={[styles.pastilleBouton, { backgroundColor: couleur }]}>{droite}</View>
              )
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fond: { backgroundColor: colors.background },
  haut: { paddingHorizontal: 12, paddingBottom: 8 },
  ligneHaute: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  capsule: { flex: 1 },
  // Arrondie et détachée comme le bandeau du dessus : deux barres de même forme, jamais une pastille posée sur un bandeau droit.
  barre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 48,
    borderRadius: 24,
  },
  titre: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.blanc },
  // La rangée à onglets, à la place du titre : elle prend la largeur restante, à côté de la flèche de retour.
  ongletsFerme: { flex: 1 },
  // Le titre sur la page (téléphone) : une ligne sans fond.
  titreLibre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    // Comme les cartes de la page (16 de chaque côté).
    paddingHorizontal: 16,
    marginBottom: 2,
    minHeight: 44,
  },
  // Une étape du fil d'Ariane : grise, on la reconnaît à la main qui apparaît au survol ; la page ouverte, elle, garde la couleur de l'écran.
  etape: { color: colors.textMuted, cursor: 'pointer' } as never,
  separateur: { color: colors.textMuted, fontWeight: '400' },
  // Sur le téléphone, le fil d'Ariane (plusieurs étapes) est un peu plus petit que le titre qu'il remplace.
  titrePhone: { fontSize: 26, lineHeight: 32, fontWeight: '800' },
  retour: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titreComptable: { paddingHorizontal: 20, paddingTop: 8 },
  pastilleBouton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 2,
    minHeight: 40,
  },
});
