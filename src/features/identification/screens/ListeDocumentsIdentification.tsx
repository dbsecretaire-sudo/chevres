import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/shared/components/Screen';
import { BlocLignes } from '@/shared/components/BlocListe';
import { ChampRecherche } from '@/shared/components/ChampRecherche';
import { EmptyState } from '@/shared/components/EmptyState';
import { ListRow } from '@/shared/components/ListRow';
import { listDocumentsIdentification } from '@/features/identification/repository';
import type { DocumentIdentification } from '@/features/identification/types';
import { DOSSIERS_DU_CADRE, titreDuDossierDuCadre } from '@/features/identification/services/dossiers';
import { GroupeAccueil } from '@/features/accueil/components/GroupeAccueil';
import { DOSSIERS_TOURISME } from '@/shared/constants/agritourisme';
import { ETAPES_ATELIER } from '@/shared/constants/cadreAtelier';
import { ROUTES } from '@/shared/constants/routes';
import { commonStyles } from '@/shared/styles/commonStyles';
import { formatDateFR } from '@/shared/utils/dates';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.identification;

/** Le dossier « sans dossier » : les documents qui ne se rangent dans aucune démarche du cadre. */
const SANS = 'sans';

/** Le titre d'un dossier : celui de la démarche du cadre réglementaire qu'il range. */
const titreDuDossier = titreDuDossierDuCadre;

/** Les dossiers par catégorie : l'atelier (fabrication, sécurité sanitaire) et le tourisme (accueil du public). */
const ETAPES_ATELIER_DOSSIERS: readonly string[] = ETAPES_ATELIER;
const GROUPES_DOSSIERS = [
  { titre: T.dossiers.categories.atelier, dossiers: ETAPES_ATELIER_DOSSIERS },
  { titre: T.dossiers.categories.tourisme, dossiers: DOSSIERS_TOURISME },
];

/** Vrai quand le document se range dans ce dossier (« sans » : aucune démarche). */
const dansLeDossier = (d: DocumentIdentification, dossier: string): boolean =>
  dossier === SANS ? !d.dossier || !DOSSIERS_DU_CADRE.includes(d.dossier) : d.dossier === dossier;

/**
 * Mon établissement › Documents d'identification, à la manière des documents liés à un contact : une recherche, puis les dossiers (un par démarche du
 * cadre réglementaire, toujours présents, avec leur nombre de contenus), « Sans dossier » seulement s'il y a des documents, et « Nouveau document ».
 * Un dossier s'ouvre sur ses documents ; la recherche trouve un document par son titre.
 */
export default function ListeDocumentsIdentification() {
  const router = useRouter();
  const { dossier } = useLocalSearchParams<{ dossier?: string }>();
  const [documents, setDocuments] = useState<DocumentIdentification[]>([]);
  const [recherche, setRecherche] = useState('');

  useFocusEffect(
    useCallback(() => {
      listDocumentsIdentification()
        .then(setDocuments)
        .catch(() => undefined);
    }, []),
  );

  const ouvrir = (document: DocumentIdentification) => router.push(ROUTES.documentIdentification(document.id) as never);
  // Le dossier passe par les paramètres de la route (forme objet : la page s'ouvre sur ce dossier, et non sur la liste des dossiers).
  const ouvrirDossier = (cle: string) => router.push({ pathname: ROUTES.DOCUMENTS_IDENTIFICATION, params: { dossier: cle } } as never);
  const requete = recherche.trim().toLowerCase();
  const titreCourant = dossier ? (dossier === SANS ? T.dossiers.sansDossier : titreDuDossier(dossier)) : T.titre;
  const nombreSansDossier = documents.filter((d) => dansLeDossier(d, SANS)).length;

  const ligneDocument = (item: DocumentIdentification) => (
    <ListRow
      key={item.id}
      title={item.titre}
      subtitle={[T.nature[item.nature], formatDateFR(item.date), item.fichiers?.length ? T.nombreFichiers(item.fichiers.length) : undefined]
        .filter(Boolean)
        .join(' · ')}
      onPress={() => ouvrir(item)}
    />
  );

  // Un dossier ouvert, ou une recherche : la liste des documents (ceux du dossier, et ceux dont le titre correspond).
  const trouves = documents.filter((d) => (dossier ? dansLeDossier(d, dossier) : true) && (!requete || d.titre.toLowerCase().includes(requete)));
  const listeDocuments = !!dossier || !!requete;

  return (
    <Screen scroll={false}>
      <Stack.Screen options={{ title: titreCourant }} />
      <ChampRecherche value={recherche} onChangeText={setRecherche} placeholder={T.dossiers.recherche} />
      <ScrollView contentContainerStyle={commonStyles.listeAvecFab} style={{ flex: 1 }}>
        {listeDocuments ? (
          trouves.length === 0 ? (
            <EmptyState title={T.aucun} />
          ) : (
            <BlocLignes>{trouves.map(ligneDocument)}</BlocLignes>
          )
        ) : (
          <>
            {/* Les dossiers par catégorie : ceux de l'atelier (fabrication, sécurité), puis ceux du tourisme (accueil du public). */}
            {GROUPES_DOSSIERS.map((groupe) => (
              <GroupeAccueil key={groupe.titre} titre={groupe.titre}>
                <BlocLignes>
                  {groupe.dossiers.map((cle) => (
                    <ListRow
                      key={cle}
                      title={titreDuDossier(cle)}
                      subtitle={T.dossiers.contenus(documents.filter((d) => d.dossier === cle).length)}
                      icone="folder-outline"
                      onPress={() => ouvrirDossier(cle)}
                    />
                  ))}
                </BlocLignes>
              </GroupeAccueil>
            ))}
            {nombreSansDossier > 0 ? (
              <BlocLignes>
                <ListRow
                  title={T.dossiers.sansDossier}
                  subtitle={T.dossiers.contenus(nombreSansDossier)}
                  icone="folder-outline"
                  onPress={() => ouvrirDossier(SANS)}
                />
              </BlocLignes>
            ) : null}
          </>
        )}
        <BlocLignes>
          <ListRow title={T.nouveau} icone="add-circle-outline" onPress={() => router.push(ROUTES.documentIdentification() as never)} />
        </BlocLignes>
      </ScrollView>
    </Screen>
  );
}
