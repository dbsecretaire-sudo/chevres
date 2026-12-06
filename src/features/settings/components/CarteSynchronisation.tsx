import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { FormField } from '@/shared/components/FormField';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { useSynchronisation } from '@/features/sync/useSynchronisation';
import { LOCALE } from '@/shared/constants/format';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.synchronisation;

/** Un bouton plus petit, pour la version compacte (la page « Mon compte »). */
const PETIT = { paddingVertical: 8, paddingHorizontal: 12 } as const;
const PETIT_TEXTE = { fontSize: 14 } as const;

interface Props {
  /** La version compacte (« Mon compte ») : sans le texte d'introduction, les boutons à droite du texte, et sans « Se déconnecter ». */
  compacte?: boolean;
}

/** La connexion au serveur de la ferme, et l'envoi ou la réception des données. */
export function CarteSynchronisation({ compacte = false }: Props = {}) {
  const { settings } = useAppSettings();
  const sync = useSynchronisation();
  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const occupe = sync.occupe !== null;

  const connecter = async () => {
    await sync.seConnecterAvec(identifiant.trim(), motDePasse);
    setMotDePasse('');
  };

  return (
    <Card>
      <Text style={commonStyles.cardTitle}>{T.titre}</Text>
      {compacte ? null : <Text style={commonStyles.muted}>{T.aide}</Text>}

      {!sync.connexion ? (
        <View style={commonStyles.gap10}>
          <FormField
            label={T.identifiant}
            value={identifiant}
            onChangeText={setIdentifiant}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FormField
            label={T.motDePasse}
            value={motDePasse}
            onChangeText={setMotDePasse}
            secureTextEntry
            autoCapitalize="none"
          />
          <Button
            label={T.seConnecter}
            onPress={connecter}
            loading={sync.occupe === 'connexion'}
            disabled={occupe || !identifiant.trim() || !motDePasse}
          />
        </View>
      ) : (
        <View style={compacte ? { flexDirection: 'row', alignItems: 'center', gap: 10 } : commonStyles.gap10}>
          <View style={compacte ? { flex: 1, gap: 4 } : commonStyles.gap10}>
            {compacte ? null : <Text style={commonStyles.line}>{T.connecteEn(sync.connexion.identifiant)}</Text>}
            <Text style={commonStyles.muted}>{T.enAttente(sync.enAttente)}</Text>
            <Text style={commonStyles.muted}>
              {settings.derniereSynchronisation
                ? T.derniere(new Date(settings.derniereSynchronisation).toLocaleString(LOCALE))
                : T.jamais}
            </Text>
          </View>
          <View style={compacte ? { flexDirection: 'row', gap: 6 } : commonStyles.row}>
            <Button
              style={compacte ? PETIT : commonStyles.flex1}
              styleTexte={compacte ? PETIT_TEXTE : undefined}
              label={sync.occupe === 'envoi' ? T.envoiEnCours : T.envoyer}
              onPress={sync.envoyer}
              loading={sync.occupe === 'envoi'}
              disabled={occupe}
            />
            <Button
              style={compacte ? PETIT : commonStyles.flex1}
              styleTexte={compacte ? PETIT_TEXTE : undefined}
              variant="secondary"
              label={T.recevoir}
              onPress={sync.recevoir}
              loading={sync.occupe === 'reception'}
              disabled={occupe}
            />
          </View>
          {compacte ? null : (
            <Button variant="secondary" label={T.seDeconnecter} onPress={sync.deconnecter} disabled={occupe} />
          )}
        </View>
      )}
    </Card>
  );
}
