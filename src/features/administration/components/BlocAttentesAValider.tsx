import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { appeler, exploitationDeLaConnexion, lireConnexion } from '@/features/sync/synchronisation';
import { regrouperSaisies, type SaisieDuGroupe } from '@/features/administration/services/groupesDeSaisies';
import { ROUTES } from '@/shared/constants/routes';
import { colors } from '@/shared/theme/colors';

/**
 * Pour le modérateur et l'administrateur : une seule tuile « Modification à valider », avec le nombre de saisies des utilisateurs qui attendent.
 * Rien pour un utilisateur, ni quand il n'y a rien à valider. Un appui ouvre les saisies à valider. Elle partage la ligne des rappels (voir l'accueil).
 */
export function BlocAttentesAValider() {
  const router = useRouter();
  const [nombre, setNombre] = useState(0);

  // Rechargé à chaque retour sur l'accueil : une saisie validée ou refusée disparaît d'ici.
  useFocusEffect(
    useCallback(() => {
      let actif = true;
      lireConnexion()
        .then(async (connexion) => {
          // Un utilisateur (ou un compte sans connexion) ne voit pas les saisies des autres.
          if (!connexion || connexion.role === 'utilisateur') return;
          const reponse = await appeler('attentes', 'GET', {
            jeton: connexion.jeton,
            parametres: `&etablissement=${await exploitationDeLaConnexion()}`,
          });
          if (!actif || reponse.statut !== 200) return;
          // Le nombre de cartes à valider (une commande finalisée, ses saisies réunies, compte pour une), comme dans l'écran.
          setNombre(regrouperSaisies((reponse.json.attentes ?? []) as SaisieDuGroupe[]).length);
        })
        .catch(() => undefined);
      return () => {
        actif = false;
      };
    }, []),
  );

  if (nombre === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Modification à valider : ${nombre}`}
      onPress={() => router.push(ROUTES.SAISIES_A_VALIDER as never)}
      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}
    >
      <Ionicons name="create-outline" size={22} color={colors.primary} />
      <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: colors.text }}>Modification à valider</Text>
      <View style={{ minWidth: 26, height: 26, borderRadius: 13, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
        <Text style={{ color: colors.blanc, fontWeight: '800', fontSize: 13 }}>{nombre}</Text>
      </View>
    </Pressable>
  );
}
