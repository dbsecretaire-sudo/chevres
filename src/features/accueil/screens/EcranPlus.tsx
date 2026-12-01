import { useState } from 'react';
import { ScrollView, Pressable, Text, View } from 'react-native';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { useRouter } from 'expo-router';
import { changerAffichage } from '@/bureau/changerAffichage';
import { TuilesDeGroupes } from '@/features/accueil/components/GroupeDeTuiles';
import { RUBRIQUES } from '@/features/accueil/rubriques/rubriquesDuPlus';
import { CarteModeAvance } from '@/features/settings/components/CarteModeAvance';
import { seDeconnecter } from '@/features/sync/synchronisation';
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
  const [deconnexionDemandee, setDeconnexionDemandee] = useState(false);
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
  // L'Atelier et le Commerce (ex-volets de la Ferme) suivent l'agritourisme, la première section.
  const volets = [
    {
      titre: 'Atelier',
      icone: 'construct-outline' as const,
      tuiles: [
        {
          cle: 'atelier',
          titre: 'Atelier',
          aide: 'Fabrication, lait, viande et stock',
          icone: 'construct-outline' as const,
          onPress: () => router.push(ROUTES.PRODUCTION as never),
        },
      ],
    },
    {
      titre: 'Commerce',
      icone: 'storefront-outline' as const,
      tuiles: [
        {
          cle: 'commerce',
          titre: 'Commerce',
          aide: 'Ventes, commandes et clients',
          icone: 'storefront-outline' as const,
          onPress: () => router.push(ROUTES.FERME_COMMERCE as never),
        },
      ],
    },
  ];
  const groupes = [
    sectionsPlus[0],
    ...volets,
    ...sectionsPlus.slice(1),
    {
      titre: 'Administrations',
      icone: 'ellipsis-horizontal' as const,
      tuiles: [
        {
          cle: 'administrateur',
          titre: 'Administrateur',
          aide: 'Comptes et rôles',
          icone: 'shield-outline' as const,
          onPress: () => router.push(ROUTES.ADMINISTRATION as never),
        },
        {
          cle: 'deconnexion',
          titre: 'Déconnexion',
          aide: 'Quitter le compte de la ferme',
          icone: 'log-out-outline' as const,
          onPress: () => setDeconnexionDemandee(true),
        },
      ],
    },
  ];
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
      <ConfirmModal
        visible={deconnexionDemandee}
        title="Déconnexion"
        message="Voulez-vous vraiment vous déconnecter de l’application ?"
        confirmLabel="Se déconnecter"
        onCancel={() => setDeconnexionDemandee(false)}
        onConfirm={() => {
          setDeconnexionDemandee(false);
          seDeconnecter().catch(() => undefined);
        }}
      />
    </ScrollView>
  );
}
