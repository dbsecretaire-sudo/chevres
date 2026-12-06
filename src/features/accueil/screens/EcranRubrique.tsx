import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { TuilesDeGroupes } from '@/features/accueil/components/GroupeDeTuiles';
import { SectionsRubrique } from '@/features/accueil/components/SectionsRubrique';
import { MenusRepliables } from '@/features/accueil/components/MenusRepliables';
import { RUBRIQUES, type Rubrique } from '@/features/accueil/rubriques/rubriquesDuPlus';
import { ROUTES } from '@/shared/constants/routes';
import { CarteModeAvance } from '@/features/settings/components/CarteModeAvance';
import { HistoriqueMouvements } from '@/features/cheptel/components/HistoriqueMouvements';
import { colors } from '@/shared/theme/colors';

/**
 * Une page de rubrique du mode avancé, comme sur la maquette : la phrase d'accroche, puis des groupes de lignes (un écran par ligne).
 * Le titre est celui de la barre du haut (voir Visites, Plus et la page Mouvement des chèvres).
 */
/** Les rubriques présentées en tuiles (les autres gardent leurs lignes). */
const TUILES_RUBRIQUE = ['commerce', 'documents', 'argent'];

/** `nomImpose` : la rubrique d'une page qui l'affiche sous sa propre adresse (ferme/documents, avec le groupe ouvert par `?ouvert=`). */
export default function EcranRubrique({ nomImpose }: { nomImpose?: string } = {}) {
  const { nom: nomDeLAdresse, ouvert } = useLocalSearchParams<{ nom?: string; ouvert?: string }>();
  const nom = nomImpose ?? nomDeLAdresse;
  const router = useRouter();
  const rubrique: Rubrique | undefined = nom ? RUBRIQUES[nom] : undefined;
  if (!rubrique) return null;
  // Les pages ouvertes depuis la Santé, le mouvement ou l'historique reviennent à leur rubrique.
  const retour = nom && ['sante', 'mouvement', 'historique'].includes(nom) ? ROUTES.rubrique(nom) : undefined;
  const adresseDe = (route: string) => (retour ? `${route}${route.includes('?') ? '&' : '?'}retour=${encodeURIComponent(retour)}` : route);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} style={{ backgroundColor: colors.background }}>
      {rubrique.sousTitre ? <Text style={{ color: colors.textMuted }}>{rubrique.sousTitre}</Text> : null}
      {/* Les réglages de l'application : le mode avancé, en tête de la page Plus. */}
      {nom === 'reglages' ? <CarteModeAvance /> : null}
      {/* Commerce, Documents et Argent : des tuiles par groupe, comme la page Visites. Une section d'une seule page est une tuile directe, qui ouvre la page ; les autres rubriques gardent leurs lignes. */}
      {nom && TUILES_RUBRIQUE.includes(nom) ? (
        <TuilesDeGroupes
          ouvertParDefaut={ouvert}
          groupes={rubrique.sections
            .filter((s) => !s.dans && s.lignes.length > 1)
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
              // Les sections rattachées (« dans » ce titre) s'affichent sous cette tuile.
              sousGroupes: rubrique.sections
                .filter((s) => s.dans === section.titre)
                .map((rattachee) => ({
                  titre: rattachee.titre,
                  tuiles: rattachee.lignes.map((l) => ({
                    cle: l.libelle,
                    titre: l.libelle,
                    aide: l.aide,
                    icone: l.icone,
                    onPress: () => router.push(adresseDe(l.route) as never),
                  })),
                })),
            }))}
          directes={rubrique.sections
            .filter((s) => !s.dans && s.lignes.length === 1)
            .map((section) => ({
              cle: section.lignes[0].libelle,
              titre: section.lignes[0].libelle,
              aide: section.lignes[0].aide,
              icone: section.lignes[0].icone,
              onPress: () => router.push(adresseDe(section.lignes[0].route) as never),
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
