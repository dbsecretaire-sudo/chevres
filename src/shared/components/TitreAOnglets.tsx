import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/shared/theme/colors';

interface OngletTitre {
  libelle: string;
  /** Absent pour la page courante : elle ne se touche pas. */
  onPress?: () => void;
}

/**
 * Un titre à onglets : la page courante en gras, au milieu d'une rangée de pages voisines (Ferme, Atelier, Commerce, Documents). Un appui sur une
 * autre page l'ouvre, sans passer par un menu.
 */
export function TitreAOnglets({ onglets, courant }: { onglets: OngletTitre[]; courant: string }) {
  return (
    <View style={styles.cadre}>
      {onglets.map((onglet, i) => {
        const actif = onglet.libelle === courant;
        return (
          <Pressable
            key={onglet.libelle}
            disabled={actif || !onglet.onPress}
            onPress={onglet.onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: actif }}
            // Chaque onglet a la même largeur : à deux onglets, chacun prend la moitié de la rangée.
            style={({ pressed }) => [
              styles.onglet,
              i > 0 && styles.separe,
              actif && styles.actif,
              pressed && !actif && styles.appuye,
            ]}
          >
            <Text style={[styles.texte, actif && styles.texteActif]} numberOfLines={1}>
              {onglet.libelle}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  cadre: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.badgeBg,
  },
  onglet: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 4 },
  separe: { borderLeftWidth: 1, borderLeftColor: colors.primary },
  actif: { backgroundColor: colors.surface },
  appuye: { opacity: 0.7 },
  texte: { fontSize: 15, fontWeight: '700', color: colors.primary },
  // La page courante se distingue par sa couleur seule : même taille et même graisse que les autres onglets.
  texteActif: { color: colors.text },
});
