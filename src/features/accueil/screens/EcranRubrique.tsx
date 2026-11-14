import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { TuilesDeGroupes } from '@/features/accueil/components/GroupeDeTuiles';
import { SectionsRubrique } from '@/features/accueil/components/SectionsRubrique';
import { MenusRepliables } from '@/features/accueil/components/MenusRepliables';
import { RUBRIQUES, type Rubrique } from '@/features/accueil/rubriques/rubriquesDuPlus';
import { ROUTES } from '@/shared/constants/routes';
import { CarteCodeAcces } from '@/features/settings/components/CarteCodeAcces';
import { CarteModeAvance } from '@/features/settings/components/CarteModeAvance';
import { HistoriqueMouvements } from '@/features/cheptel/components/HistoriqueMouvements';
import { colors } from '@/shared/theme/colors';

/**
 * Une page de rubrique du mode avancé, comme sur la maquette : la phrase d'accroche, puis des groupes de lignes (un écran par ligne).
 * Le titre est celui de la barre du haut (voir Visites, Plus et la page Mouvement des chèvres).
 */
/** Les rubriques présentées en tuiles (les autres gardent leurs lignes). */
const TUILES_RUBRIQUE = ['commerce', 'documents', 'argent'];

export default function EcranRubrique() {
  const { nom } = useLocalSearchParams<{ nom?: string }>();
  const router = useRouter();
  const rubrique: Rubrique | undefined = nom ? RUBRIQUES[nom] : undefined;
  if (!rubrique) return null;
  // Les pages ouvertes depuis la Santé, le mouvement ou l'historique reviennent à leur rubrique.
  const retour = nom && ['sante', 'mouvement', 'historique'].includes(nom) ? ROUTES.rubrique(nom) : undefined;
  const adresseDe = (route: string) => (retour ? `${route}${route.includes('?') ? '&' : '?'}retour=${encodeURIComponent(retour)}` : route);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} style={{ backgroundColor: colors.background }}>
      {rubrique.sousTitre ? <Text style={{ color: colors.textMuted }}>{rubrique.sousTitre}</Text> : null}
      {/* Les réglages de l'application : le mode avancé et le code d'accès, en tête de la page Plus. */}
      {nom === 'reglages' ? (
        <>
          <CarteModeAvance />
          <CarteCodeAcces />
        </>
      ) : null}
      {/* Commerce, Documents et Argent : des tuiles par groupe, comme la page Visites. Les autres rubriques gardent leurs lignes. */}
      {nom && TUILES_RUBRIQUE.includes(nom) ? (
        <TuilesDeGroupes
          groupes={rubrique.sections
            .filter((s) => s.lignes.length > 0)
            .map((section) => ({
              titre: section.titre,
              icone: section.lignes[0].icone,
              tuiles: section.lignes.map((l) => ({
                cle: l.libelle,
                titre: l.libelle,
                aide: l.aide,
                icone: l.icone,
                onPress: () => router.push(adresseDe(l.route) as never),
              })),
            }))}
        />
      ) : nom === 'sante' ? (
        /* La Santé : ses menus restent dépliés, comme Gestion (les pages ouvertes depuis la Santé reviennent à la Santé). */
        <SectionsRubrique sections={rubrique.sections} retour={retour} />
      ) : (
        <MenusRepliables>
          <SectionsRubrique sections={rubrique.sections} retour={retour} />
        </MenusRepliables>
      )}
      {/* Les mouvements de l'année active, sous les boutons : une recherche, le plus récent en tête. */}
      {nom === 'mouvement' ? <HistoriqueMouvements /> : null}
    </ScrollView>
  );
}
