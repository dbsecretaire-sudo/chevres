import { ScrollView, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { changerAffichage } from '@/bureau/changerAffichage';
import { TuilesDeGroupes } from '@/features/accueil/components/GroupeDeTuiles';
import { RUBRIQUES } from '@/features/accueil/rubriques/rubriquesDuPlus';
import { CarteModeAvance } from '@/features/settings/components/CarteModeAvance';
import { ROUTES } from '@/shared/constants/routes';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';
import { AFFICHAGE, modeAffichage, type ModeAffichage } from '@/shared/utils/affichage';
import { estBureau } from '@/shared/utils/plateforme';

/**
 * La page « Plus » : l'exploitation (agritourisme, établissement, listes, données, réglages), puis le mode avancé, l'administration et la déconnexion,
 * et l'affichage. Comme les autres pages, chaque titre est une tuile (deux par ligne) ; un appui déroule sa liste.
 */
export default function EcranPlus() {
  const router = useRouter();
  // Sous Windows, les autres affichages (version Windows soft, mobile, sobre) : un choix recharge la fenêtre.
  const autresAffichages: ModeAffichage[] = estBureau() ? Object.values(AFFICHAGE).filter((mode) => mode !== modeAffichage) : [];
  const sectionsPlus = RUBRIQUES.reglages.sections.map((section) => ({
    titre: section.titre,
    icone: section.lignes[0].icone,
    tuiles: section.lignes.map((ligne) => ({
      cle: ligne.libelle,
      titre: ligne.libelle,
      aide: ligne.aide,
      icone: ligne.icone,
      onPress: () => router.push(ligne.route as never),
    })),
  }));
  // Les activités annexes (agritourisme, atelier) sont la première section ; le Commerce est dans la Ferme.
  const groupes = sectionsPlus;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} style={{ backgroundColor: colors.background }}>
      <CarteModeAvance />
      <TuilesDeGroupes
        groupes={groupes}
        directes={[
          {
            cle: 'saisies',
            titre: 'Saisies à valider',
            icone: 'checkmark-done-outline' as const,
            principale: true,
            onPress: () => router.push(ROUTES.SAISIES_A_VALIDER as never),
          },
          // Les administrations : une tuile qui ouvre directement la page Administrateur (comptes et rôles).
          {
            cle: 'administrations',
            titre: 'Administrations',
            icone: 'shield-outline' as const,
            onPress: () => router.push(ROUTES.ADMINISTRATION as never),
          },
        ]}
      />
      {autresAffichages.length > 0 ? (
        <View style={{ gap: 10, marginTop: 8 }}>
          <Text style={{ color: colors.textMuted, fontWeight: '700' }}>{TEXTES.navigation.affichage.titre}</Text>
          {autresAffichages.map((mode) => (
            <Pressable
              key={mode}
              accessibilityRole="button"
              onPress={() => changerAffichage(mode)}
              style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}
            >
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>{TEXTES.navigation.affichage[mode]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
