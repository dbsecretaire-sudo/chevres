import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { lireArchiveCommercial, enregistrerEtapeAccueil } from '@/features/commercial/repository';
import { contratResponsabiliteCivile, etapesAccueilManquantes } from '@/features/commercial/services/accueilPublic';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { ArchiveCommercial } from '@/features/commercial/types';
import { enregistrerDocumentIdentification, listDocumentsIdentification, supprimerDocumentIdentification } from '@/features/identification/repository';
import type { DocumentIdentification } from '@/features/identification/types';
import { ListeFichiers } from '@/features/fichiers/components/ListeFichiers';
import { choisirFichiers, ouvrirPiece, rangerFichier, supprimerPiece } from '@/features/fichiers/services/pieces';
import type { PieceJointe } from '@/features/fichiers/types';
import type { EtapeReglementaire } from '@/features/stock/types';
import { Checkbox } from '@/shared/components/Checkbox';
import { DateField } from '@/shared/components/DateField';
import { FormField } from '@/shared/components/FormField';
import { Screen } from '@/shared/components/Screen';
import { SectionDeroulante } from '@/shared/components/SectionDeroulante';
import { ETAPE_ACCUEIL, ETAPES_ACCUEIL_OBLIGATOIRES } from '@/shared/constants/agritourisme';
import { TYPES_FICHIERS_ACCEPTES } from '@/shared/constants/fichiers';
import { NATURE_DOCUMENT_IDENTIFICATION } from '@/shared/constants/identification';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { todayISO } from '@/shared/utils/dates';

const T = TEXTES.commercial.agritourisme.accueilPublic;

/** Les démarches dans l'ordre où on les fait : les obligatoires d'abord, puis celles à vérifier. */
const ETAPES: string[] = Object.values(ETAPE_ACCUEIL).sort(
  (a, b) => Number(ETAPES_ACCUEIL_OBLIGATOIRES.includes(b)) - Number(ETAPES_ACCUEIL_OBLIGATOIRES.includes(a)),
);

/**
 * Les démarches pour accueillir du public à la ferme (déclaration en mairie comme établissement recevant du public, sécurité incendie, accessibilité, assurance,
 * DDPP…) : chacune avec sa case « Fait », sa date, sa référence et ses pièces jointes, comme le dossier réglementaire des savons. Tant qu'une démarche obligatoire
 * manque, un rappel s'affiche sur l'accueil.
 */
export default function AccueilPublic() {
  const [archive, setArchive] = useState<ArchiveCommercial | null>(null);
  /** La démarche déroulée : une seule à la fois ; toutes sont enroulées à l'ouverture. */
  const [ouverte, setOuverte] = useState<string | null>(null);
  const basculer = (cle: string) => setOuverte((actuelle) => (actuelle === cle ? null : cle));
  /** Les documents d'identification : ceux du dossier d'une démarche sont ses pièces (rangées là, comme dans le cadre de l'atelier). */
  const [documents, setDocuments] = useState<DocumentIdentification[]>([]);
  // L'assurance se lit dans les assurances (le contrat de responsabilité civile), et n'a pas de saisie ici.
  const { settings } = useAppSettings();
  const contratRC = contratResponsabiliteCivile(settings.exploitation?.contratsAssurance);
  const charger = useCallback(
    () =>
      Promise.all([lireArchiveCommercial(), listDocumentsIdentification()])
        .then(([commercial, docs]) => {
          setArchive(commercial);
          setDocuments(docs);
        })
        .catch(() => undefined),
    [],
  );
  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );

  if (!archive) return <Screen>{null}</Screen>;

  const manque = etapesAccueilManquantes(archive, !!contratRC);
  const etape = (e: string): EtapeReglementaire =>
    e === ETAPE_ACCUEIL.ASSURANCE
      ? { fait: contratRC ? true : undefined, date: contratRC?.debut, reference: contratRC?.numero, fichiers: contratRC?.fichiers }
      : (archive.accueilPublic?.[e] ?? {});
  const maj = async (e: string, modification: Partial<EtapeReglementaire>) => {
    await enregistrerEtapeAccueil(e, modification);
    await charger();
  };
  /** Un fichier ajouté à une démarche est un document d'identification de son dossier (il apparaît aussi dans Documents d'identification). */
  const ajouterFichiers = async (e: string) => {
    try {
      for (const choisi of await choisirFichiers(TYPES_FICHIERS_ACCEPTES, true)) {
        const piece = await rangerFichier(choisi);
        await enregistrerDocumentIdentification({
          titre: piece.nom.replace(/\.[^.]+$/, ''),
          nature: NATURE_DOCUMENT_IDENTIFICATION[0],
          date: todayISO(),
          dossier: e,
          fichiers: [piece],
        });
      }
      await charger();
    } catch (erreur: unknown) {
      Alert.alert(erreur instanceof Error ? erreur.message : TEXTES.fichiers.erreurAjout);
    }
  };
  const retirerFichier = async (e: string, piece: PieceJointe) => {
    const doc = documents.find((d) => d.fichiers?.some((f) => f.id === piece.id));
    await supprimerPiece(piece);
    if (doc) await supprimerDocumentIdentification(doc.id);
    // Un fichier d'avant ce rangement, encore attaché à la démarche : il s'enlève de la démarche.
    else await maj(e, { fichiers: (etape(e).fichiers ?? []).filter((f) => f.id !== piece.id) });
    await charger();
  };

  return (
    <Screen>
      <Text style={commonStyles.note}>{T.intro}</Text>
      <Text style={commonStyles.lineBold}>
        {manque.length === 0 ? T.enRegle : T.incomplet(manque.map((e) => T.etapes[e as keyof typeof T.etapes].titre).join(', '))}
      </Text>
      {ETAPES.map((e) => {
        const textes = T.etapes[e as keyof typeof T.etapes];
        const donnees = etape(e);
        const obligatoire = ETAPES_ACCUEIL_OBLIGATOIRES.includes(e);
        return (
          // Tout est enroulé : une démarche se déroule d'un appui sur son titre ; une pastille « ! » signale une démarche obligatoire pas encore faite.
          <SectionDeroulante
            key={e}
            accordeon
            titre={`${textes.titre} · ${obligatoire ? T.obligatoire : T.facultatif}${donnees.fait ? ` · ${T.fait}` : ''}`}
            ouverte={ouverte === e}
            onBasculer={() => basculer(e)}
            alerte={obligatoire && !donnees.fait}
            etat={!!donnees.fait}
          >
            <Text style={commonStyles.note}>{textes.aide}</Text>
            {/* Les liens vers les guides officiels, quand la démarche en a. */}
            {((textes as { liens?: readonly { titre: string; url: string }[] }).liens ?? []).map((lien) => (
              <Pressable key={lien.url} onPress={() => void Linking.openURL(lien.url)} accessibilityRole="link">
                <Text style={commonStyles.lien}>{lien.titre}</Text>
              </Pressable>
            ))}
            {e === ETAPE_ACCUEIL.ASSURANCE ? (
              // L'assurance : le contrat de responsabilité civile, saisi dans les assurances (Comptabilité › Trésorerie) ; on le lit ici.
              <View style={{ gap: 6 }}>
                <Text style={commonStyles.note}>
                  {contratRC
                    ? `Contrat : ${contratRC.nom}`
                    : 'Aucun contrat de responsabilité civile. Saisissez-le dans Comptabilité › Trésorerie, dans les assurances, en cochant « Responsabilité civile ».'}
                </Text>
                {contratRC ? (
                  <>
                    {donnees.date ? <Text style={commonStyles.valueText}>{`${T.date} : ${donnees.date}`}</Text> : null}
                    {donnees.reference ? <Text style={commonStyles.valueText}>{`${textes.reference} : ${donnees.reference}`}</Text> : null}
                    {(donnees.fichiers ?? []).map((piece) => (
                      <Pressable key={piece.id} onPress={() => void ouvrirPiece(piece)} accessibilityRole="link">
                        <Text style={commonStyles.lien}>{piece.nom}</Text>
                      </Pressable>
                    ))}
                  </>
                ) : null}
              </View>
            ) : (
              <>
                <Checkbox
                  label={T.fait}
                  value={!!donnees.fait}
                  onChange={(fait) => maj(e, { fait: fait || undefined, date: fait && !donnees.date ? todayISO() : donnees.date })}
                />
                <DateField label={T.date} value={donnees.date ?? ''} onChange={(date) => maj(e, { date })} />
                <FormField
                  label={textes.reference}
                  defaultValue={donnees.reference ?? ''}
                  onEndEditing={(ev) => {
                    maj(e, { reference: ev.nativeEvent.text.trim() || undefined });
                  }}
                />
                <View>
                  <ListeFichiers
                    titre={T.fichiers}
                    libelleAjout={T.ajouterFichier}
                    pieces={[...(donnees.fichiers ?? []), ...documents.filter((d) => d.dossier === e).flatMap((d) => d.fichiers ?? [])]}
                    onAjouter={() => ajouterFichiers(e)}
                    onRetirer={(piece) => retirerFichier(e, piece)}
                  />
                </View>
              </>
            )}
          </SectionDeroulante>
        );
      })}
    </Screen>
  );
}
