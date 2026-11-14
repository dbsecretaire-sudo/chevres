import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '@/shared/components/Button';
import { DateField } from '@/shared/components/DateField';
import { FormField } from '@/shared/components/FormField';
import { Screen } from '@/shared/components/Screen';
import { ListeFichiers } from '@/features/fichiers/components/ListeFichiers';
import { choisirFichiers, rangerFichier, supprimerPiece } from '@/features/fichiers/services/pieces';
import type { PieceJointe } from '@/features/fichiers/types';
import { produitAnalyse } from '@/features/analyses/services/analysesProduits';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { ControleProduit as Controle } from '@/features/settings/settings';
import { TYPES_ANALYSES_ACCEPTES } from '@/shared/constants/fichiers';
import { retournerALaPageDAvant } from '@/shared/navigation/retourAvant';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { generateId } from '@/shared/utils/id';
import { todayISO } from '@/shared/utils/dates';

const T = TEXTES.analysesProduits.controles;

/**
 * Un contrôle d'un produit (DDPP, inspecteur, organisme) : sa date, son motif, l'organisme, le résultat noté et le compte rendu en pièce jointe.
 * Un contrôle déjà enregistré s'ouvre par son identifiant (`?id=`) ; sans identifiant, c'est un nouveau contrôle du produit (`?produit=`).
 */
export default function ControleProduit() {
  const router = useRouter();
  const { produit: demande, id } = useLocalSearchParams<{ produit?: string; id?: string }>();
  const produit = produitAnalyse(demande);
  const { settings, patchSettings } = useAppSettings();
  const infos = settings.exploitation;
  const existant = id ? infos?.controlesProduits?.[produit]?.find((c) => c.id === id) : undefined;

  const [date, setDate] = useState(existant?.date ?? todayISO());
  const [type, setType] = useState(existant?.type ?? '');
  const [organisme, setOrganisme] = useState(existant?.organisme ?? '');
  const [resultat, setResultat] = useState(existant?.resultat ?? '');
  const [notes, setNotes] = useState(existant?.notes ?? '');
  const [fichiers, setFichiers] = useState<PieceJointe[]>(existant?.fichiers ?? []);
  /** Les pièces retirées : effacées à l'enregistrement seulement, comme pour une analyse. */
  const [retires, setRetires] = useState<PieceJointe[]>([]);

  const ajouter = async () => {
    try {
      for (const choisi of await choisirFichiers(TYPES_ANALYSES_ACCEPTES, true)) {
        const piece = await rangerFichier(choisi);
        setFichiers((actuelles) => [...actuelles, piece]);
      }
    } catch (e: unknown) {
      Alert.alert(e instanceof Error ? e.message : TEXTES.fichiers.erreurAjout);
    }
  };

  const retirer = (piece: PieceJointe) => {
    setFichiers((actuelles) => actuelles.filter((p) => p !== piece));
    setRetires((actuelles) => [...actuelles, piece]);
  };

  const enregistrer = async () => {
    const controle: Controle = {
      id: existant?.id ?? generateId(),
      date,
      type: type.trim() || T.titre,
      organisme: organisme.trim() || undefined,
      resultat: resultat.trim() || undefined,
      notes: notes.trim() || undefined,
      fichiers: fichiers.length > 0 ? fichiers : undefined,
    };
    const autres = (infos?.controlesProduits?.[produit] ?? []).filter((c) => c.id !== controle.id);
    await patchSettings({
      exploitation: { ...infos, controlesProduits: { ...infos?.controlesProduits, [produit]: [...autres, controle] } },
    });
    for (const piece of retires) await supprimerPiece(piece);
    retournerALaPageDAvant(router);
  };

  const supprimer = () => {
    if (!existant) return;
    Alert.alert(T.supprimerQuestion, T.supprimerMessage, [
      { text: TEXTES.commun.general.annuler, style: 'cancel' },
      {
        text: T.supprimer,
        style: 'destructive',
        onPress: async () => {
          const autres = (infos?.controlesProduits?.[produit] ?? []).filter((c) => c.id !== existant.id);
          await patchSettings({
            exploitation: { ...infos, controlesProduits: { ...infos?.controlesProduits, [produit]: autres } },
          });
          for (const piece of [...fichiers, ...retires]) await supprimerPiece(piece);
          retournerALaPageDAvant(router);
        },
      },
    ]);
  };

  return (
    <Screen>
      <DateField label={T.champs.date} required value={date} onChange={setDate} />
      <FormField label={T.champs.type} value={type} onChangeText={setType} placeholder={T.champs.typeExemple} />
      <FormField label={T.champs.organisme} value={organisme} onChangeText={setOrganisme} />
      <FormField label={T.champs.resultat} value={resultat} onChangeText={setResultat} placeholder={T.champs.resultatExemple} />
      <FormField label={T.champs.notes} value={notes} onChangeText={setNotes} multiline style={commonStyles.textarea} />
      <ListeFichiers
        titre={T.champs.fichiers}
        libelleAjout={TEXTES.fichiers.ajouter}
        aide={T.aideFichiers}
        pieces={fichiers}
        onAjouter={ajouter}
        onRetirer={retirer}
      />
      <View style={commonStyles.gap10}>
        <Button label={T.enregistrer} onPress={enregistrer} />
        {existant ? <Button variant="danger" label={T.supprimer} onPress={supprimer} /> : null}
      </View>
    </Screen>
  );
}
