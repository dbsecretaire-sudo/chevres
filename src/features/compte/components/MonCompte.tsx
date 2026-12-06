import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ROUTES } from '@/shared/constants/routes';
import { ROLE } from '@/shared/constants/roles';
import { colors } from '@/shared/theme/colors';
import { lireConnexion, seDeconnecter, surDeconnexion, type Connexion } from '@/features/sync/synchronisation';
import { lirePseudo, nomAffiche } from '@/features/compte/profil';

/** Le libellé de chaque rôle du compte. */
export const LIBELLE_ROLE: Record<string, string> = {
  administrateur: 'Administrateur',
  moderateur: 'Modérateur',
  utilisateur: 'Utilisateur',
};

/** Le libellé de l'option qui bascule de mode : celui vers lequel on passe (le mode berger depuis le mode avancé, et l'inverse). */
export function libelleBasculeDeMode(role: string | undefined): string {
  return role === ROLE.BERGER ? 'Passer en mode avancé' : 'Passer en mode berger';
}

interface Props {
  /** Absente sur les écrans de choix : le menu ne propose alors pas « Changer de mode ». */
  onChangerDeMode?: () => void;
  /** Le libellé de l'option de bascule de mode (voir libelleBasculeDeMode). */
  libelleChangerDeMode?: string;
  /** L'écran de choix de l'établissement n'a pas la navigation de l'application : la page du compte n'y est pas accessible, l'option n'est pas proposée. */
  sansGestionDuCompte?: boolean;
  /** Ouvre le choix de l'établissement : proposé dans le menu pour l'administrateur seulement, et seulement si l'écran le fournit. */
  onChangerDEtablissement?: () => void;
  /** Le côté où le menu s'ouvre, sous l'avatar : à droite (par défaut), ou à gauche (l'en-tête du mode simple). */
  cote?: 'gauche' | 'droite';
}

/**
 * Le compte de la ferme connecté sur cet appareil : un bonhomme (avatar) dans l'en-tête. Un appui déroule un menu : le nom du compte (sans action),
 * la déconnexion, la gestion du compte (la page « Mon compte »), et, pour le modérateur et l'administrateur, le changement de mode.
 * Rien ne s'affiche sans connexion.
 */
export function MonCompte({ onChangerDeMode, libelleChangerDeMode, onChangerDEtablissement, sansGestionDuCompte, cote = 'droite' }: Props) {
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const [connexion, setConnexion] = useState<Connexion | null>(null);
  const [menuOuvert, setMenuOuvert] = useState(false);
  // Le pseudo (enregistré sur le serveur, depuis « Mon compte ») : relu à chaque ouverture du menu, pour rester à jour.
  const [pseudo, setPseudo] = useState<string | undefined>(undefined);

  useEffect(() => {
    lireConnexion()
      .then(setConnexion)
      .catch(() => setConnexion(null));
    // Une déconnexion (depuis ce menu, ou ailleurs) retire l'avatar : l'écran de connexion reprend la main.
    return surDeconnexion(() => setConnexion(null));
  }, []);

  if (!connexion) return null;

  const ouvrirMenu = () => {
    lirePseudo(connexion.jeton, connexion.identifiant)
      .then(setPseudo)
      .finally(() => setMenuOuvert(true));
  };

  const deconnecter = () => {
    setMenuOuvert(false);
    void seDeconnecter();
  };

  const gestionDuCompte = () => {
    setMenuOuvert(false);
    router.push(ROUTES.COMPTE as never);
  };

  // Le modérateur et l'administrateur choisissent leur mode (avancé ou normal) : le compte « utilisateur » reste en mode normal.
  const peutChangerDeMode =
    !!onChangerDeMode && (connexion.role === 'administrateur' || connexion.role === 'moderateur');
  const changerDeMode = () => {
    setMenuOuvert(false);
    onChangerDeMode?.();
  };

  // L'administrateur change d'établissement (le modérateur et le compte utilisateur n'en ont pas le choix).
  const peutChangerEtablissement = !!onChangerDEtablissement && connexion.role === 'administrateur';
  const changerDEtablissement = () => {
    setMenuOuvert(false);
    onChangerDEtablissement?.();
  };

  // Le séparateur du haut n'a de sens qu'avec des actions entre lui et la déconnexion (sinon deux séparateurs se suivent).
  const actionsAuMilieu = !sansGestionDuCompte || peutChangerEtablissement || peutChangerDeMode;

  return (
    <>
      <Pressable
        onPress={ouvrirMenu}
        accessibilityRole="button"
        accessibilityLabel="Mon compte"
        style={styles.avatar}
      >
        <Ionicons name="person" size={20} color={colors.blanc} />
      </Pressable>

      <Modal visible={menuOuvert} transparent animationType="fade" onRequestClose={() => setMenuOuvert(false)}>
        <Pressable style={styles.fond} onPress={() => setMenuOuvert(false)}>
          <View style={[styles.menu, cote === 'gauche' ? styles.menuGauche : styles.menuDroite, { top: top + 64 }]}>
            <Text style={styles.nom}>{nomAffiche(pseudo, connexion.identifiant)}</Text>
            {connexion.role ? <Text style={styles.role}>{LIBELLE_ROLE[connexion.role] ?? connexion.role}</Text> : null}
            {actionsAuMilieu ? <View style={styles.separateur} /> : null}
            {sansGestionDuCompte ? null : (
              <Pressable onPress={gestionDuCompte} accessibilityRole="button" style={styles.ligne}>
                <Ionicons name="settings-outline" size={20} color={colors.text} />
                <Text style={styles.libelle}>Gestion du compte</Text>
              </Pressable>
            )}
            {peutChangerEtablissement ? (
              <Pressable onPress={changerDEtablissement} accessibilityRole="button" style={styles.ligne}>
                <Ionicons name="home-outline" size={20} color={colors.text} />
                <Text style={styles.libelle}>Changer d’établissement</Text>
              </Pressable>
            ) : null}
            {peutChangerDeMode ? (
              <Pressable onPress={changerDeMode} accessibilityRole="button" style={styles.ligne}>
                <Ionicons name="swap-horizontal-outline" size={20} color={colors.text} />
                <Text style={styles.libelle}>{libelleChangerDeMode ?? 'Changer de mode'}</Text>
              </Pressable>
            ) : null}
            {/* La déconnexion, à part, en bas du menu. */}
            <View style={styles.separateur} />
            <Pressable onPress={deconnecter} accessibilityRole="button" style={styles.ligne}>
              <Ionicons name="log-out-outline" size={20} color={colors.danger} />
              <Text style={[styles.libelle, { color: colors.danger }]}>Déconnexion</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.15)' },
  menu: {
    position: 'absolute',
    minWidth: 220,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  menuDroite: { right: 16 },
  menuGauche: { left: 16 },
  nom: { paddingHorizontal: 12, paddingTop: 10, fontSize: 15, fontWeight: '700', color: colors.text },
  role: { paddingHorizontal: 12, paddingBottom: 10, fontSize: 13, color: colors.textMuted },
  separateur: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 12 },
  libelle: { fontSize: 16, color: colors.text },
});
