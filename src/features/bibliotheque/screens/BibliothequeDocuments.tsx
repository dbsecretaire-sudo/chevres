import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Screen } from '@/shared/components/Screen';
import { ChampRecherche } from '@/shared/components/ChampRecherche';
import { documentsRecherches } from '@/features/bibliotheque/services/recherche';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { EmptyState } from '@/shared/components/EmptyState';
import { LigneDeBloc } from '@/shared/components/BlocListe';
import { ListRow } from '@/shared/components/ListRow';
import { lireBibliotheque, retirerDocument } from '@/features/bibliotheque/repository';
import type { DocumentGenere } from '@/features/bibliotheque/types';
import { ouvrirPiece, piecesDisponibles, pieceExiste, supprimerPiece } from '@/features/fichiers/services/pieces';
import { enregistrerSurAppareil } from '@/features/bibliotheque/services/telechargement';
import { miniaturePdf } from '@/features/bibliotheque/services/miniaturePdf';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR } from '@/shared/utils/dates';

const T = TEXTES.export.bibliotheque;

/** « 17/10/2026 à 14:32 » d'une date ISO. */
const quand = (iso: string): string => `${formatDateFR(iso.slice(0, 10))} · ${iso.slice(11, 16)}`;

/**
 * Une ligne de document : la première page du PDF en miniature à gauche (une icône en attendant, ou si elle ne se lit pas), le titre et la date.
 */
function LigneDocument({ document, trailing, onPress }: { document: DocumentGenere; trailing: ReactNode; onPress: () => void }) {
  const [uri, setUri] = useState<string | undefined>();
  useEffect(() => {
    let actif = true;
    miniaturePdf(document.piece)
      .then((miniature) => {
        if (actif) setUri(miniature);
      })
      .catch(() => undefined);
    return () => {
      actif = false;
    };
  }, [document.piece]);
  return (
    <ListRow
      title={document.titre}
      subtitle={`${quand(document.genereLe)} · ${document.nomFichier}`}
      image={uri ? { uri } : undefined}
      icone={uri ? undefined : 'document-text-outline'}
      trailing={trailing}
      onPress={onPress}
    />
  );
}

/**
 * La bibliothèque : tous les documents (PDF) que l'application a générés, du plus récent au plus ancien, pour garder un historique. Un appui
 * rouvre le document (pour l'envoyer ou l'imprimer de nouveau) ; on peut en retirer un de la liste.
 */
export default function BibliothequeDocuments() {
  const [documents, setDocuments] = useState<DocumentGenere[]>([]);
  const [aRetirer, setARetirer] = useState<DocumentGenere | null>(null);
  const [manquant, setManquant] = useState(false);
  const [recherche, setRecherche] = useState('');
  const affiches = useMemo(() => documentsRecherches(documents, recherche), [documents, recherche]);

  const charger = useCallback(() => lireBibliotheque().then(setDocuments), []);
  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );

  const ouvrir = async (document: DocumentGenere) => {
    // Sur le web, le fichier n'est pas rangé dans le navigateur : il est lu depuis le serveur à l'ouverture (sans vérifier le disque).
    if (piecesDisponibles() && !(await pieceExiste(document.piece))) return setManquant(true);
    setManquant(false);
    try {
      await ouvrirPiece(document.piece);
    } catch (erreur) {
      // Un document fait sur un autre appareil n'est là qu'une fois envoyé au serveur : on le dit au lieu d'une erreur brute.
      Alert.alert(
        'Document pas encore disponible',
        `${erreur instanceof Error ? erreur.message : 'Ouverture impossible.'}\nIl a été fait sur un autre appareil : ouvrez l’application là-bas pour l’envoyer, puis réessayez.`,
      );
    }
  };

  const telecharger = async (document: DocumentGenere) => {
    if (!(await pieceExiste(document.piece))) return setManquant(true);
    setManquant(false);
    try {
      await enregistrerSurAppareil(document.piece);
    } catch {
      Alert.alert(T.enregistrementImpossible);
    }
  };

  return (
    <Screen scroll={false}>
      <View style={commonStyles.topPadded}>
        <ChampRecherche value={recherche} onChangeText={setRecherche} placeholder={T.rechercher} />
        <Text style={commonStyles.note}>{T.aide}</Text>
      </View>
      {manquant ? <Text style={commonStyles.mutedItalic}>{T.fichierManquant}</Text> : null}
      <FlatList
        data={affiches}
        keyExtractor={(d) => d.id}
        contentContainerStyle={commonStyles.listeBlocAvecFab}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<EmptyState title={recherche.trim() ? T.aucunResultat : T.aucun} />}
        renderItem={({ item, index }) => (
          <LigneDeBloc index={index} total={affiches.length}>
            <LigneDocument
              document={item}
              trailing={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  {piecesDisponibles() ? (
                    <Ionicons name="download-outline" size={22} color={colors.primary} onPress={() => telecharger(item)} />
                  ) : null}
                  <Ionicons name="trash-outline" size={22} color={colors.danger} onPress={() => setARetirer(item)} />
                </View>
              }
              onPress={() => ouvrir(item)}
            />
          </LigneDeBloc>
        )}
      />
      <ConfirmModal
        visible={!!aRetirer}
        title={T.retirerQuestion}
        message={T.retirerMessage}
        confirmLabel={TEXTES.commun.general.supprimer}
        onCancel={() => setARetirer(null)}
        onConfirm={async () => {
          const document = aRetirer;
          setARetirer(null);
          if (!document) return;
          // La ligne disparaît tout de suite ; le fichier (qui peut manquer) s'efface ensuite sans bloquer la liste.
          setDocuments((courants) => courants.filter((d) => d.id !== document.id));
          try {
            await retirerDocument(document.id);
            await supprimerPiece(document.piece);
          } catch {
            // Le fichier n'est plus là : la liste, elle, est déjà à jour.
          } finally {
            charger();
          }
        }}
      />
    </Screen>
  );
}
