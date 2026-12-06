import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { useBibliothequeRechargeable } from '@/features/bibliotheque/hooks/useBibliotheque';
import { PastilleAlerte } from '@/shared/components/PastilleAlerte';
import { AncreVisite } from '@/shared/components/AncreVisite';
import { useDocumentsCirculationManquants } from '@/features/comptabilite/hooks/useDocumentsCirculationManquants';
import { documentsDuType } from '@/features/bibliotheque/services/recherche';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ROUTES } from '@/shared/constants/routes';
import { useAdresseCourante } from '@/shared/hooks/useAdresseCourante';
import { Screen } from '@/shared/components/Screen';
import { BlocLignes } from '@/shared/components/BlocListe';
import { GroupeAccueil } from '@/features/accueil/components/GroupeAccueil';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { LigneFiltres } from '@/features/etablissements/components/LigneFiltres';
import { ListRow } from '@/shared/components/ListRow';
import type { Chevre } from '@/features/cheptel/types';
import { SelecteurEspece } from '@/features/etablissements/components/SelecteurEspece';
import { FenetreEstive } from '@/features/cheptel/components/FenetreEstive';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { anneesDuSuivi } from '@/features/cheptel/services/suiviMouvements';
import { deEspeceCourante } from '@/features/cheptel/utils/espece';
import { exporterBordereauxPertePdf } from '@/features/export/documents/bordereauPertePdf';
import { exporterCheptelPdf } from '@/features/export/documents/pdfExport';
import { ecouterProgressionPdf, type ProgressionPdf } from '@/features/export/services/htmlPdf';
import { exporterRecensementPdf } from '@/features/export/documents/recensementPdf';
import { recensementAnnuel } from '@/features/cheptel/services/recensement';
import { exporterSuiviMouvementsPdf, especeDuSuivi } from '@/features/export/documents/suiviMouvementsPdf';
import { ouvrirPiece } from '@/features/fichiers/services/pieces';
import type { PieceJointe } from '@/features/fichiers/types';
import { loadAllYears } from '@/shared/storage/localStore';
import { CATEGORIE_STOCKAGE } from '@/shared/constants/stockage';
import { commonStyles } from '@/shared/styles/commonStyles';
import { colors } from '@/shared/theme/colors';
import { currentYear, formatDateFR } from '@/shared/utils/dates';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.cheptel.suiviMouvements;

/** Les documents qui se génèrent d'un appui : un document par ligne. */
type Document = 'suivi' | 'bordereaux' | 'recensement' | 'boucles' | 'registre';

/**
 * Ouvre un document de la bibliothèque sans faire tomber l'écran. Sur le web, un document fait sur un autre appareil n'est là qu'une fois envoyé
 * au serveur : tant qu'il ne l'est pas, on le dit au lieu d'afficher une erreur brute.
 */
async function ouvrirDocument(piece: PieceJointe): Promise<void> {
  try {
    await ouvrirPiece(piece);
  } catch (erreur) {
    Alert.alert(
      'Document pas encore disponible',
      `${erreur instanceof Error ? erreur.message : 'Ouverture impossible.'}\nIl a été fait sur un autre appareil : ouvrez l’application là-bas pour l’envoyer, puis réessayez.`,
    );
  }
}

/** La barre d'avancement d'un PDF fabriqué sur le web : la feuille en cours sur le total. */
export function BarreProgression({ progression }: { progression: ProgressionPdf }) {
  const feuille = Math.min(progression.fait + 1, progression.total);
  const pourcentage = progression.total > 0 ? Math.round((progression.fait / progression.total) * 100) : 0;
  return (
    <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 6 }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.badgeBg, overflow: 'hidden' }}>
        <View style={{ height: 6, width: `${pourcentage}%`, backgroundColor: colors.primary }} />
      </View>
      <Text style={commonStyles.note}>{`Feuille ${feuille} sur ${progression.total}`}</Text>
    </View>
  );
}

/** L'écran du dossier PAC. */
export default function DossierPac() {
  return (
    <Screen>
      <ContenuDossierPac />
    </Screen>
  );
}

/**
 * Le dossier PAC : une seule liste de documents. Sur chaque ligne, l'œil ouvre le dernier document généré, et le plus en fabrique un nouveau
 * d'après le cheptel (il s'ajoute à ceux déjà là). La circulation et l'estive ouvrent leur propre page. Dessous : le calcul du recensement, et la bibliothèque.
 */
export function ContenuDossierPac({
  partie = 'tout',
  avant,
  apres,
}: {
  /**
   * Ce que la page montre : « registre » (les documents : le suivi des mouvements et les documents déjà générés), « declarations » (les organismes : le
   * recensement annuel et la déclaration d'estive), ou « tout » (l'écran du dossier PAC).
   */
  partie?: 'tout' | 'registre' | 'declarations';
  /** Des lignes de plus avant les documents (le carnet de naissance). */
  avant?: ReactNode;
  /** Des lignes de plus à la suite des autres lignes (les terrains, ou les autres documents des animaux). */
  apres?: ReactNode;
}) {
  const registre = partie !== 'declarations';
  const declarations = partie !== 'registre';
  const pourOrganismes = partie !== 'tout';
  const router = useRouter();
  const retour = useAdresseCourante();
  const { espece } = useEtablissement();
  const [annees, setAnnees] = useState<number[]>([]);
  // L'année est celle de la barre du haut (la même partout) : pas de second choix d'année sur cette page.
  const { settings } = useAppSettings();
  /** Le document en cours de génération (sa ligne montre un indicateur, les autres attendent). */
  const [encours, setEncours] = useState<Document | null>(null);
  /** Vrai quand les bordereaux demandés n'ont aucune perte à déclarer. */
  const [sansPerte, setSansPerte] = useState(false);
  const [estiveOuverte, setEstiveOuverte] = useState(false);
  const [detailOuvert, setDetailOuvert] = useState(false);
  const [animauxDuCheptel, setAnimauxDuCheptel] = useState<Chevre[]>([]);
  /** L'avancement du PDF en cours de fabrication sur le web (la barre s'affiche sous sa ligne). */
  const [progression, setProgression] = useState<ProgressionPdf | null>(null);
  useEffect(() => ecouterProgressionPdf(setProgression), []);

  useEffect(() => {
    loadAllYears(CATEGORIE_STOCKAGE.CHEPTEL).then((tous) => {
      setAnnees(anneesDuSuivi(deEspeceCourante(tous), currentYear()));
      setAnimauxDuCheptel(deEspeceCourante(tous));
    });
  }, [espece]);

  const anneesChoisies = settings.toutesAnnees ? annees : [settings.anneeActive];
  const annee = settings.toutesAnnees ? currentYear() : settings.anneeActive;
  // Le recensement de l'année choisie d'après le cheptel : de quoi expliquer son nombre de petits nés.
  const recensement = animauxDuCheptel.length > 0 ? recensementAnnuel(animauxDuCheptel, annee + 1) : null;
  const rienAFaire = annees.length === 0;
  const { documents: generes, recharger } = useBibliothequeRechargeable();
  /** Les documents de circulation qui manquent (ventes et dépenses d'animaux vivants) : une pastille sur la ligne. */
  const manquants = useDocumentsCirculationManquants().length;
  const titreRecensement = `${T.recensement.bouton.replace(' (PDF)', '')} ${annee + 1}`;

  const generer = async (document: Document, creer: (annees: number[]) => Promise<number | void>) => {
    setEncours(document);
    setSansPerte(false);
    try {
      const nombre = await creer(anneesChoisies);
      if (nombre === 0) setSansPerte(true);
    } catch (erreur) {
      // Un document qui ne se fabrique pas doit le dire : sinon le plus ne fait rien, sans explication.
      Alert.alert(
        'Document impossible à générer',
        erreur instanceof Error ? erreur.message : 'Erreur inconnue.',
      );
    } finally {
      // Le document généré (s'il a été rangé) apparaît tout de suite sur sa ligne.
      await recharger();
      setEncours(null);
    }
  };
  /** Générer n'est possible qu'à vide : rien à reporter, ou un autre document en cours. */
  const peutGenerer = !encours && !rienAFaire;

  /** Une ligne de document : l'œil (le dernier généré, grisé s'il n'y en a pas), et le plus (en fabriquer un nouveau). */
  const ligneDocument = (
    document: Document,
    titre: string,
    aide: string,
    racines: string[],
    creer: (annees: number[]) => Promise<number | void>,
  ) => {
    const faits = documentsDuType(generes, racines);
    const dernier = faits[0];
    const dateDuDernier = dernier
      ? T.gestes.genere(formatDateFR(dernier.genereLe.slice(0, 10)), faits.length)
      : T.gestes.jamais;
    return (
      <View key={document}>
        <ListRow
          title={titre}
          subtitle={`${aide}\n${dateDuDernier}`}
          // Un appui sur la ligne ouvre le dernier document (le plus, lui, en génère un nouveau).
          onPress={dernier ? () => ouvrirDocument(dernier.piece) : undefined}
          trailing={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={T.gestes.voir}
                disabled={!dernier}
                hitSlop={10}
                onPress={() => dernier && ouvrirDocument(dernier.piece)}
                style={{ opacity: dernier ? 1 : 0.3 }}
              >
                <Ionicons name="eye-outline" size={24} color={colors.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={T.gestes.nouveau}
                disabled={!peutGenerer}
                hitSlop={10}
                onPress={() => generer(document, creer)}
                style={{ opacity: peutGenerer ? 1 : 0.3 }}
              >
                {encours === document ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                )}
              </Pressable>
            </View>
          }
        />
        {encours === document && progression ? <BarreProgression progression={progression} /> : null}
      </View>
    );
  };

  /** La dernière déclaration d'estive archivée (son fichier s'appelle « declaration_estive_<année> »). */
  const derniereEstive = documentsDuType(generes, ['declaration_estive'])[0];

  return (
    <>
      {/* L'espèce, en haut : ce que les documents ci-dessous reprennent. */}
      <LigneFiltres>
        <SelecteurEspece />
      </LigneFiltres>
      {pourOrganismes ? null : <Text style={commonStyles.note}>{T.fenetreAide}</Text>}
      {!especeDuSuivi(espece) ? <Text style={commonStyles.mutedItalic}>{T.pasPourCetteEspece}</Text> : null}
      {rienAFaire ? <Text style={commonStyles.mutedItalic}>{T.aucunAnimal}</Text> : null}

      <GroupeAccueil titre={T.gestes.titre}>
        <BlocLignes>
          {avant}
          {registre
            ? ligneDocument(
                'suivi',
                T.lignes.suivi.titre,
                T.lignes.suivi.aide,
                ['suivi_mouvements'],
                exporterSuiviMouvementsPdf,
              )
            : null}
          {pourOrganismes
            ? null
            : ligneDocument(
                'bordereaux',
                T.lignes.bordereaux.titre,
                T.lignes.bordereaux.aide,
                ['bordereaux_perte'],
                exporterBordereauxPertePdf,
              )}
          {/* Le répertoire des boucles : sa fenêtre (un répertoire par année depuis l'installation, et avant l'installation). Le plus est
              désactivé ici : on en génère dans la fenêtre. */}
          {registre ? (
            <ListRow
              title={T.lignes.repertoireBoucles.titre}
              subtitle={T.lignes.repertoireBoucles.aide}
              onPress={() => router.push(ROUTES.CHEPTEL_REPERTOIRE_BOUCLES as never)}
              trailing={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={T.gestes.voir}
                    hitSlop={10}
                    onPress={() => router.push(ROUTES.CHEPTEL_REPERTOIRE_BOUCLES as never)}
                  >
                    <Ionicons name="eye-outline" size={24} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={T.gestes.nouveau}
                    disabled
                    hitSlop={10}
                    style={{ opacity: 0.3 }}
                  >
                    <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                  </Pressable>
                </View>
              }
            />
          ) : null}
          {registre
            ? ligneDocument(
                'registre',
                T.lignes.registreCheptel.titre,
                T.lignes.registreCheptel.aide,
                ['cheptel'],
                exporterCheptelPdf,
              )
            : null}
          {declarations
            ? ligneDocument(
                'recensement',
                titreRecensement,
                T.lignes.recensement.aide(annee),
                ['recensement'],
                async () => exporterRecensementPdf(annee),
              )
            : null}
          {/* La circulation : sa page (on y voit les documents, et on en ajoute). */}
          {pourOrganismes ? null : (
            <AncreVisite id="dossier.circulation">
              <ListRow
                title={TEXTES.cheptel.circulation.ligneDossier}
                subtitle={TEXTES.cheptel.circulation.aideDossier}
                onPress={() => router.push(ROUTES.documentsCirculationDepuis(retour) as never)}
                trailing={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    {manquants > 0 ? <PastilleAlerte taille={18} /> : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={T.gestes.voir}
                      hitSlop={10}
                      onPress={() => router.push(ROUTES.documentsCirculationDepuis(retour) as never)}
                    >
                      <Ionicons name="eye-outline" size={24} color={colors.primary} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={T.gestes.nouveau}
                      hitSlop={10}
                      onPress={() => router.push(ROUTES.documentsCirculationDepuis(retour) as never)}
                      style={{ opacity: 0.3 }}
                    >
                      {/* Estompé comme l'œil « rien à voir » : ce plus ouvre la page des documents de circulation, où l'on en ajoute. */}
                      <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                    </Pressable>
                  </View>
                }
              />
            </AncreVisite>
          )}
          {/* La déclaration d'estive : sa fenêtre, pour la voir ou la remplir. */}
          {registre ? (
            <ListRow
              title={T.estive.bouton.replace('…', '')}
              subtitle={T.lignes.estive.aide}
              onPress={derniereEstive ? () => ouvrirDocument(derniereEstive.piece) : undefined}
              trailing={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  {/* L'œil ouvre la déclaration gardée (la dernière archivée) ; le plus ouvre la fenêtre pour en remplir une autre. */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={T.gestes.voir}
                    disabled={!derniereEstive}
                    hitSlop={10}
                    onPress={() => derniereEstive && ouvrirDocument(derniereEstive.piece)}
                    style={{ opacity: derniereEstive ? 1 : 0.3 }}
                  >
                    <Ionicons name="eye-outline" size={24} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={T.gestes.nouveau}
                    hitSlop={10}
                    onPress={() => setEstiveOuverte(true)}
                  >
                    <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                  </Pressable>
                </View>
              }
            />
          ) : null}
          {apres}
        </BlocLignes>
      </GroupeAccueil>
      {sansPerte ? <Text style={commonStyles.mutedItalic}>{T.aucunePerte}</Text> : null}

      {/* Le calcul du recensement : replié, pour ne pas allonger la page. */}
      {declarations ? (
        <Pressable onPress={() => setDetailOuvert(!detailOuvert)} hitSlop={8}>
          <Text style={commonStyles.lien}>
            {detailOuvert ? T.lignes.masquerDetail : T.lignes.voirDetail(annee + 1)}
          </Text>
        </Pressable>
      ) : null}
      {declarations && detailOuvert ? (
        <>
          <Text style={commonStyles.note}>{T.recensement.aide(annee)}</Text>
          {recensement && recensement.nesTotal > 0 ? (
            <Text style={commonStyles.note}>
              {T.recensement.detailNes(
                annee,
                recensement.nesTotal,
                recensement.nesSansBoucle,
                recensement.nesMorts,
                recensement.nes,
              )}
            </Text>
          ) : null}
          <Text style={commonStyles.note}>{T.aideBordereaux}</Text>
        </>
      ) : null}

      {/* Tous les PDF déjà générés, pour garder un historique. */}
      {registre ? (
        <BlocLignes>
          <ListRow
            title={TEXTES.export.bibliotheque.bouton}
            subtitle={TEXTES.export.bibliotheque.aide}
            trailing={<Ionicons name="time-outline" size={22} color={colors.primary} />}
            onPress={() => router.push(ROUTES.bibliothequeDepuis(retour) as never)}
          />
        </BlocLignes>
      ) : null}
      <FenetreEstive visible={estiveOuverte} annee={annee} onClose={() => setEstiveOuverte(false)} />
    </>
  );
}
