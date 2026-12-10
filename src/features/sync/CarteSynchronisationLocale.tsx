import { Text, View } from 'react-native';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { useSynchronisationLocale } from '@/features/sync/useSynchronisationLocale';
import { LOCALE } from '@/shared/constants/format';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.synchronisation;

/** Un bouton plus petit, comme dans la carte de synchronisation de « Mon compte ». */
const PETIT = { paddingVertical: 8, paddingHorizontal: 12 } as const;
const PETIT_TEXTE = { fontSize: 14 } as const;

/** La copie locale de l'appareil (« Mon compte ») : envoyer les modifications dans la copie, et les recevoir de la copie. */
export function CarteSynchronisationLocale() {
  const sync = useSynchronisationLocale();
  const occupe = sync.occupe !== null;

  return (
    <Card>
      <Text style={commonStyles.cardTitle}>{T.titreLocale}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={commonStyles.muted}>{T.enAttenteLocale(sync.enAttente)}</Text>
          <Text style={commonStyles.muted}>
            {sync.derniere ? T.derniereLocale(new Date(sync.derniere).toLocaleString(LOCALE)) : T.jamaisLocale}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Button
            style={PETIT}
            styleTexte={PETIT_TEXTE}
            label={T.envoyerLocal}
            onPress={sync.envoyer}
            loading={sync.occupe === 'envoi'}
            disabled={occupe}
          />
          <Button
            style={PETIT}
            styleTexte={PETIT_TEXTE}
            variant="secondary"
            label={T.recevoirLocal}
            onPress={sync.recevoir}
            loading={sync.occupe === 'reception'}
            disabled={occupe}
          />
        </View>
      </View>
    </Card>
  );
}
