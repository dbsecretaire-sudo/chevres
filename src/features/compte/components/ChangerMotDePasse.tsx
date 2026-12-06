import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { appeler } from '@/features/sync/synchronisation';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';

/** Un mot de passe : au moins 9 caractères, comme côté serveur. */
export const MOT_DE_PASSE_MINIMUM = 9;

const bouton = { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999 } as const;

interface Props {
  jeton: string;
  /** Le titre de la section : il s'affiche à gauche, avec le bouton « Modifier » à droite (sur la même ligne). Absent : le bouton seul. */
  titre?: string;
  /** Appelée après l'essai, avec le message à montrer (le succès ou l'erreur du serveur). */
  onApres: (message: string) => Promise<void> | void;
}

/** Changer son propre mot de passe. Réservé au modérateur et à l'administrateur (le serveur le refuse pour les autres). */
export function ChangerMotDePasse({ jeton, titre, onApres }: Props) {
  const [ancien, setAncien] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);

  const changer = async () => {
    if (nouveau.length < MOT_DE_PASSE_MINIMUM) return setErreur(`Le nouveau mot de passe doit faire ${MOT_DE_PASSE_MINIMUM} caractères au moins.`);
    if (nouveau !== confirmation) return setErreur('La confirmation ne correspond pas au nouveau mot de passe.');
    setErreur(null);
    const reponse = await appeler('mot_de_passe', 'POST', { jeton, corps: { ancien, nouveau } });
    if (reponse.statut === 200) {
      setAncien('');
      setNouveau('');
      setConfirmation('');
      setOuvert(false);
    }
    await onApres(reponse.statut === 200 ? 'Mot de passe modifié.' : (reponse.json.erreur ?? 'Changement impossible.'));
  };

  const boutonOuvrir = (
    <Pressable
      accessibilityRole="button"
      onPress={() => setOuvert(true)}
      style={[bouton, { borderWidth: 1, borderColor: colors.primary, alignSelf: titre ? undefined : 'flex-start' }]}
    >
      <Text style={{ color: colors.primary, fontWeight: '700' }}>{titre ? 'Modifier' : 'Modifier mon mot de passe'}</Text>
    </Pressable>
  );

  if (!ouvert && !titre) return boutonOuvrir;

  // Le titre (à gauche) et, quand on ne modifie pas, le bouton « Modifier » (à droite), sur la même ligne.
  const entete = titre ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{titre}</Text>
      {ouvert ? null : boutonOuvrir}
    </View>
  ) : null;

  if (!ouvert) return entete;

  const champ = { backgroundColor: colors.background, borderRadius: 10, borderWidth: 1, borderColor: colors.border, padding: 10, color: colors.text } as const;
  return (
    <View style={{ gap: 8 }}>
      {entete}
      <TextInput value={ancien} onChangeText={setAncien} placeholder="Ancien mot de passe" placeholderTextColor={colors.textMuted} secureTextEntry style={champ} />
      <TextInput value={nouveau} onChangeText={setNouveau} placeholder="Nouveau mot de passe" placeholderTextColor={colors.textMuted} secureTextEntry style={champ} />
      <TextInput value={confirmation} onChangeText={setConfirmation} placeholder="Retape le nouveau mot de passe" placeholderTextColor={colors.textMuted} secureTextEntry style={champ} />
      {erreur ? <Text style={{ color: colors.danger }}>{erreur}</Text> : null}
      <View style={commonStyles.row}>
        <Pressable accessibilityRole="button" onPress={changer} style={[bouton, { backgroundColor: colors.primary }]}>
          <Text style={{ color: colors.blanc, fontWeight: '700' }}>Enregistrer le mot de passe</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setOuvert(false)} style={[bouton, { borderWidth: 1, borderColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, fontWeight: '700' }}>Annuler</Text>
        </Pressable>
      </View>
    </View>
  );
}
