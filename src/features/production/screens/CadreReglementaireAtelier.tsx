import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { ApercuPiece } from '@/features/fichiers/components/ApercuPiece';
import { choisirFichiers, rangerFichier, supprimerPiece } from '@/features/fichiers/services/pieces';
import { listControles } from '@/features/exploitation/repository/controles';
import { getSettings } from '@/features/settings/settings';
import {
  enregistrerDocumentIdentification,
  listDocumentsIdentification,
  supprimerDocumentIdentification,
} from '@/features/identification/repository';
import type { DocumentIdentification } from '@/features/identification/types';
import { listVisitesVeterinaire } from '@/features/sante/repository/visitesVeterinaire';
import { lireArchiveStock } from '@/features/stock/repository';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { EtapeReglementaire } from '@/features/stock/types';
import { ETAPES_SYNCHRONISEES, detailSynchro, etatSynchro, type DetailSynchro } from '@/features/production/services/cadreSynchro';
import { listFournisseurs } from '@/features/fournisseurs/repository';
import { Button } from '@/shared/components/Button';
import { Checkbox } from '@/shared/components/Checkbox';
import { DateField } from '@/shared/components/DateField';
import { FormField } from '@/shared/components/FormField';
import { Screen } from '@/shared/components/Screen';
import { SectionDeroulante } from '@/shared/components/SectionDeroulante';
import { ETAPE_ATELIER, ETAPES_ATELIER, ETAPES_ATELIER_OBLIGATOIRES } from '@/shared/constants/cadreAtelier';
import { TYPES_FICHIERS_ACCEPTES } from '@/shared/constants/fichiers';
import { NATURE_DOCUMENT_IDENTIFICATION } from '@/shared/constants/identification';
import { ROUTES } from '@/shared/constants/routes';
import { commonStyles } from '@/shared/styles/commonStyles';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';
import { todayISO } from '@/shared/utils/dates';

const T = TEXTES.exploitation.cadreAtelier;

/**
 * Le cadre réglementaire de l'atelier : ce qu'il faut avoir fait pour fabriquer et vendre des fromages, de la viande, de la charcuterie (déclaration d'activité, plan de maîtrise
 * sanitaire, analyses, santé du troupeau, étiquetage, agrément, abattage, vente directe) et les points propres à la Corse (le brocciu AOP). Certaines démarches se cochent
 * d'elles-mêmes, d'après les données de l'application (voir cadreSynchro). Chaque démarche garde sa date, sa référence, et ses justificatifs : on ajoute un fichier ici, il
 * est rangé dans le dossier de la démarche, et sa miniature s'affiche. C'est un pense-bête : il ne remplace ni la DDPP, ni l'INAO, ni la chambre d'agriculture.
 */
export default function CadreReglementaireAtelier() {
  const router = useRouter();
  const { settings, patchSettings } = useAppSettings();
  const infos = settings.exploitation;
  const etapes = infos?.cadreAtelier ?? {};
  /** Les démarches cochées d'elles-mêmes, d'après les données lues à l'ouverture. */
  const [synchro, setSynchro] = useState<Record<string, boolean>>({});
  /** La date et le laboratoire de la dernière démarche synchronisée, d'après les données (affichés tant qu'on ne les modifie pas). */
  const [detail, setDetail] = useState<Partial<Record<string, DetailSynchro>>>({});
  /** Le nom de chaque laboratoire (fournisseur), par identifiant. */
  const [laboratoires, setLaboratoires] = useState<Record<string, string>>({});
  /** Ce qui est fait : pour une démarche synchronisée, d'après les données ; sinon, la case cochée. */
  const faitDe = (cle: string): boolean => (ETAPES_SYNCHRONISEES.includes(cle) ? !!synchro[cle] : !!etapes[cle]?.fait);
  const manque = ETAPES_ATELIER_OBLIGATOIRES.filter((e) => !faitDe(e));
  /** La démarche déroulée : une seule à la fois ; toutes sont enroulées à l'ouverture. */
  const [ouverte, setOuverte] = useState<string | null>(null);
  const basculer = (cle: string) => setOuverte((actuelle) => (actuelle === cle ? null : cle));
  /** Les documents d'identification : ceux d'un dossier sont les justificatifs de sa démarche. */
  const [documents, setDocuments] = useState<DocumentIdentification[]>([]);
  useFocusEffect(
    useCallback(() => {
      const annee = new Date().getFullYear();
      Promise.all([
        listDocumentsIdentification(),
        listVisitesVeterinaire(annee),
        listControles(annee),
        lireArchiveStock(),
        getSettings(),
        listFournisseurs(),
      ])
        .then(([docs, visites, controles, archive, settings, fournisseurs]) => {
          setDocuments(docs);
          const analysesProduits = settings.exploitation?.analysesProduits ?? [];
          setDetail(detailSynchro({ visites, controles, analysesProduits, annee }));
          setLaboratoires(Object.fromEntries(fournisseurs.map((f) => [f.id, f.nomEntreprise])));
          setSynchro(
            etatSynchro({
              documents: docs,
              visites,
              controles,
              analysesProduits: settings.exploitation?.analysesProduits ?? [],
              annee,
              lots: archive.lots ?? [],
              recettes: archive.recettes ?? [],
            }),
          );
        })
        .catch(() => undefined);
    }, []),
  );

  const maj = (cle: string, modification: Partial<EtapeReglementaire>) =>
    patchSettings({ exploitation: { ...infos, cadreAtelier: { ...etapes, [cle]: { ...(etapes[cle] ?? {}), ...modification } } } });

  /** Ajoute des fichiers à la démarche : chacun devient un document rangé dans son dossier. */
  const ajouterDocuments = async (cle: string) => {
    try {
      for (const choisi of await choisirFichiers(TYPES_FICHIERS_ACCEPTES, true)) {
        const piece = await rangerFichier(choisi);
        await enregistrerDocumentIdentification({
          titre: piece.nom.replace(/\.[^.]+$/, ''),
          nature: NATURE_DOCUMENT_IDENTIFICATION[0],
          date: todayISO(),
          dossier: cle,
          fichiers: [piece],
        });
      }
      setDocuments(await listDocumentsIdentification());
    } catch (erreur: unknown) {
      Alert.alert(erreur instanceof Error ? erreur.message : TEXTES.fichiers.erreurAjout);
    }
  };

  /** Retire un justificatif : son document et ses fichiers sont effacés (après confirmation). */
  const retirerDocument = (d: DocumentIdentification) => {
    Alert.alert(T.supprimerDocumentQuestion, '', [
      { text: TEXTES.commun.general.annuler, style: 'cancel' },
      {
        text: TEXTES.commun.general.supprimer,
        style: 'destructive',
        onPress: async () => {
          await Promise.all((d.fichiers ?? []).map(supprimerPiece));
          await supprimerDocumentIdentification(d.id);
          setDocuments(await listDocumentsIdentification());
        },
      },
    ]);
  };

  return (
    <Screen>
      <Text style={commonStyles.note}>{T.intro}</Text>
      <Text style={commonStyles.lineBold}>
        {manque.length === 0 ? T.enRegle : T.incomplet(manque.map((e) => T.etapes[e as keyof typeof T.etapes].titre).join(', '))}
      </Text>
      {ETAPES_ATELIER.map((cle) => {
        const textes = T.etapes[cle as keyof typeof T.etapes];
        const donnees = etapes[cle] ?? {};
        const obligatoire = ETAPES_ATELIER_OBLIGATOIRES.includes(cle);
        const synchronisee = ETAPES_SYNCHRONISEES.includes(cle);
        const fait = faitDe(cle);
        const justificatifs = documents.filter((d) => d.dossier === cle);
        // Les analyses : le laboratoire de la dernière, à défaut celui qu'on a noté.
        const auto = detail[cle];
        const referenceAffichee = donnees.reference ?? (auto?.laboratoireId ? (laboratoires[auto.laboratoireId] ?? '') : '');
        return (
          // Tout est enroulé : une démarche se déroule d'un appui sur son titre ; une pastille « ! » signale une démarche obligatoire pas encore faite.
          <SectionDeroulante
            key={cle}
            accordeon
            titre={`${textes.titre} · ${obligatoire ? T.obligatoire : T.aVerifier}${fait ? ` · ${T.fait}` : ''}`}
            ouverte={ouverte === cle}
            onBasculer={() => basculer(cle)}
            alerte={obligatoire && !fait}
            etat={fait}
          >
            <Text style={commonStyles.note}>{textes.aide}</Text>
            {textes.liens.map((lien) => (
              <Pressable key={lien.url} onPress={() => void Linking.openURL(lien.url)} accessibilityRole="link">
                <Text style={commonStyles.lien}>{lien.titre}</Text>
              </Pressable>
            ))}
            {synchronisee ? (
              <Text style={commonStyles.valueText}>
                {`${T.synchro.coche} ${T.synchro[cle as keyof typeof T.synchro] ?? ''}`}
              </Text>
            ) : (
              <Checkbox
                label={T.fait}
                value={!!donnees.fait}
                onChange={(f) => maj(cle, { fait: f || undefined, date: f && !donnees.date ? todayISO() : donnees.date })}
              />
            )}
            <DateField label={T.date} value={donnees.date ?? auto?.date ?? ''} onChange={(date) => maj(cle, { date })} />
            <FormField
              key={referenceAffichee}
              label={textes.reference}
              defaultValue={referenceAffichee}
              onEndEditing={(ev) => {
                maj(cle, { reference: ev.nativeEvent.text.trim() || undefined });
              }}
            />
            {/* Le bilan sanitaire et le contrôle laitier ne demandent aucun document : on vérifie seulement qu'on est à jour. */}
            {cle === ETAPE_ATELIER.SANTE_TROUPEAU || cle === ETAPE_ATELIER.ANALYSES ? null : (
            <View style={{ gap: 8 }}>
              <Text style={commonStyles.lineBold}>{T.documents}</Text>
              <Text style={commonStyles.note}>{T.aideDocuments}</Text>
              {justificatifs.length === 0 ? <Text style={commonStyles.note}>{T.aucunDocument}</Text> : null}
              {justificatifs.map((d) => (
                <View key={d.id} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[commonStyles.valueText, { flex: 1 }]}>{d.titre}</Text>
                    <Pressable onPress={() => retirerDocument(d)} hitSlop={8} accessibilityLabel={TEXTES.commun.general.supprimer}>
                      <Ionicons name="trash-outline" size={22} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  {(d.fichiers ?? []).map((piece) => (
                    <ApercuPiece key={piece.id} piece={piece} />
                  ))}
                </View>
              ))}
              <Button variant="secondary" label={T.ajouterDocument} onPress={() => void ajouterDocuments(cle)} />
              <Pressable onPress={() => router.push(ROUTES.DOCUMENTS_IDENTIFICATION as never)} accessibilityRole="link">
                <Text style={commonStyles.lien}>{T.gererDocuments}</Text>
              </Pressable>
            </View>
            )}
          </SectionDeroulante>
        );
      })}
      <SectionDeroulante accordeon titre={T.notes} ouverte={ouverte === 'notes'} onBasculer={() => basculer('notes')}>
        <Text style={commonStyles.note}>{T.aideNotes}</Text>
        <FormField
          label={T.notes}
          defaultValue={infos?.notesCadreAtelier ?? ''}
          multiline
          style={commonStyles.textarea}
          onEndEditing={(ev) => {
            patchSettings({ exploitation: { ...infos, notesCadreAtelier: ev.nativeEvent.text.trim() || undefined } });
          }}
        />
      </SectionDeroulante>
    </Screen>
  );
}
