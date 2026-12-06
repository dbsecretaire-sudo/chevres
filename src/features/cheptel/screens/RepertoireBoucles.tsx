import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useBibliothequeRechargeable } from '@/features/bibliotheque/hooks/useBibliotheque';
import { ouvrirPiece } from '@/features/fichiers/services/pieces';
import {
  genererRepertoireBoucles,
  nomFichierRepertoire,
  resumeDesPeriodes,
  type PeriodeRepertoire,
  type ResumePeriode,
} from '@/features/export/documents/bouclesPdf';
import { ecouterProgressionPdf, type ProgressionPdf } from '@/features/export/services/htmlPdf';
import { BarreProgression } from '@/features/cheptel/screens/DossierPac';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { FORMAT_EXPORT } from '@/shared/constants/export';
import { ListRow } from '@/shared/components/ListRow';
import { BlocLignes } from '@/shared/components/BlocListe';
import { Screen } from '@/shared/components/Screen';
import { commonStyles } from '@/shared/styles/commonStyles';
import { colors } from '@/shared/theme/colors';
import { currentYear, formatDateFR } from '@/shared/utils/dates';

/** La clé d'une période (une année, ou avant l'installation) : elle sert à reconnaître la ligne en cours de génération. */
const cleDe = (periode: PeriodeRepertoire): string => ('annee' in periode ? String(periode.annee) : 'avant');

/** Le nom du fichier archivé d'une période, tel que la bibliothèque le garde. */
const fichierDe = (periode: PeriodeRepertoire): string =>
  `${nomFichierRepertoire(periode)}.${FORMAT_EXPORT.PDF}`;

/**
 * Les périodes du répertoire : une par année depuis l'installation (la plus récente d'abord), puis celle d'avant l'installation (en bas).
 */
function periodesDuRepertoire(installation: string | undefined, annee: number): PeriodeRepertoire[] {
  const premiereAnnee = installation ? Number(installation.slice(0, 4)) : annee;
  return [
    ...Array.from({ length: Math.max(annee - premiereAnnee + 1, 0) }, (_, i) => ({
      annee: annee - i,
    })),
    ...(installation ? [{ avantInstallation: true as const }] : []),
  ];
}

/**
 * La fenêtre du répertoire des boucles : une ligne par année depuis l'installation (la plus récente en haut), puis une ligne pour les boucles d'avant
 * l'installation. Les années se lisent d'après la date d'achat des boucles. Sur chaque ligne, le titre dit les sortes de boucles de la période, et
 * la ligne les dates d'achat ; l'œil ouvre le dernier répertoire généré, et le plus en génère un nouveau (rangé avec les documents générés).
 */
export default function RepertoireBoucles() {
  const { settings } = useAppSettings();
  const installation = settings.exploitation?.dateInstallation;
  const { documents: generes, recharger } = useBibliothequeRechargeable();
  const [encours, setEncours] = useState<string | null>(null);
  const [progression, setProgression] = useState<ProgressionPdf | null>(null);
  useEffect(() => ecouterProgressionPdf(setProgression), []);

  const annee = currentYear();
  const periodes = periodesDuRepertoire(installation, annee);
  /** Le résumé de chaque période (ses sortes de boucles, ses dates d'achat), dans l'ordre des périodes. */
  const [resumes, setResumes] = useState<ResumePeriode[]>([]);
  useEffect(() => {
    let actif = true;
    resumeDesPeriodes(periodesDuRepertoire(installation, annee)).then((liste) => {
      if (actif) setResumes(liste);
    });
    return () => {
      actif = false;
    };
  }, [installation, annee]);

  /** Les répertoires déjà générés pour une période, le plus récent d'abord. */
  const fichiersDe = (periode: PeriodeRepertoire) =>
    generes
      .filter((document) => document.nomFichier === fichierDe(periode))
      .sort((a, b) => b.genereLe.localeCompare(a.genereLe));

  const generer = async (periode: PeriodeRepertoire) => {
    setEncours(cleDe(periode));
    try {
      await genererRepertoireBoucles(periode);
    } catch (erreur) {
      Alert.alert(
        'Document impossible à générer',
        erreur instanceof Error ? erreur.message : 'Erreur inconnue.',
      );
    } finally {
      // Le répertoire généré (s'il a été rangé) apparaît tout de suite sur sa ligne.
      await recharger();
      setEncours(null);
    }
  };

  const ouvrir = async (periode: PeriodeRepertoire) => {
    const dernier = fichiersDe(periode)[0];
    if (!dernier) return;
    try {
      await ouvrirPiece(dernier.piece);
    } catch (erreur) {
      Alert.alert(
        'Document pas encore disponible',
        erreur instanceof Error ? erreur.message : 'Ouverture impossible.',
      );
    }
  };

  return (
    <Screen>
      {installation ? null : (
        <Text style={commonStyles.note}>
          Renseignez la date d’installation dans « Mon établissement » : les années se calculent d’après elle.
        </Text>
      )}
      <BlocLignes>
        {periodes.map((periode, rang) => {
          const cle = cleDe(periode);
          const dernier = fichiersDe(periode)[0];
          const resume = resumes[rang];
          const sortes = resume?.sortes.length ? ` : ${resume.sortes.join(', ')}` : '';
          const titre =
            'annee' in periode
              ? `${periode.annee}${sortes}`
              : `Boucles avant l’installation (${formatDateFR(installation ?? '')})${sortes}`;
          const achats = resume?.achats.length
            ? `Achats : ${resume.achats.map((date) => formatDateFR(date)).join(', ')}`
            : '';
          const generation = dernier
            ? `Généré le ${formatDateFR(dernier.genereLe.slice(0, 10))}`
            : 'Rien n’est encore généré.';
          const peutGenerer = encours === null;
          return (
            <View key={cle}>
              <ListRow
                title={titre}
                subtitle={[achats, generation].filter(Boolean).join('\n')}
                trailing={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Voir le dernier répertoire"
                      disabled={!dernier}
                      hitSlop={10}
                      onPress={() => ouvrir(periode)}
                      style={{ opacity: dernier ? 1 : 0.3 }}
                    >
                      <Ionicons name="eye-outline" size={24} color={colors.primary} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Générer le répertoire"
                      disabled={!peutGenerer}
                      hitSlop={10}
                      onPress={() => generer(periode)}
                      style={{ opacity: peutGenerer ? 1 : 0.3 }}
                    >
                      <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                    </Pressable>
                  </View>
                }
              />
              {encours === cle && progression ? <BarreProgression progression={progression} /> : null}
            </View>
          );
        })}
      </BlocLignes>
    </Screen>
  );
}
