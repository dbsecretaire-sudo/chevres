import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { Contact } from '@/features/contacts/services/contacts';
import { listTousControles } from '@/features/exploitation/repository/controles';
import { dossiersTouristiques, nombreDeContenus } from '@/features/exploitation/services/dossiersDeContenus';
import type { Controle } from '@/features/exploitation/types';
import { BlocLignes } from '@/shared/components/BlocListe';
import { GroupeAccueil } from '@/features/accueil/components/GroupeAccueil';
import { ListRow } from '@/shared/components/ListRow';
import { TableauDeDonnees, type ColonneDuTableau } from '@/shared/components/TableauDeDonnees';
import { useDispositionComptable } from '@/shared/hooks/useDispositionComptable';
import { useFichesDuLieu } from '@/features/production/context/FichesDuLieu';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.production.lieux.tourisme.dossiers;

/**
 * Les dossiers touristiques, sur la page de l'office de tourisme : ceux qu'on a marqués touristiques dans les dossiers d'un contact (la Route des Sens
 * Authentiques de l'ODARC…), chacun avec le contact qui le range. On ne les crée pas ici : un dossier devient touristique depuis le dossier du contact.
 */
export function DossiersTouristiques({
  contacts,
  exclure = [],
  ouvrir,
}: {
  /** Tous les contacts : le contact qui range un dossier peut être un autre (l'ODARC). */
  contacts: Contact[];
  /** Les partenaires de la page : leurs dossiers touristiques sont déjà sous eux, ils ne se répètent pas ici. */
  exclure?: readonly Contact[];
  ouvrir: (route: string) => void;
}) {
  const [controles, setControles] = useState<Controle[]>([]);
  const comptable = useDispositionComptable();
  const fiches = useFichesDuLieu();

  useFocusEffect(
    useCallback(() => {
      listTousControles()
        .then(setControles)
        .catch(() => undefined);
    }, []),
  );

  const dossiers = dossiersTouristiques(controles)
    .map(({ entree, dossier }) => ({
      entree,
      dossier,
      contact: contacts.find(
        (c) =>
          (!!c.fournisseur && entree.fournisseurId === c.fournisseur.id) ||
          (!!c.client && entree.clientId === c.client.id),
      ),
    }))
    // Un dossier d'un partenaire est sous lui : ici, ceux des intervenants qui ne sont pas partenaires.
    .filter(({ contact }) => !contact || !exclure.some((p) => p.cle === contact.cle));

  // Le poste de comptabilité : un tableau (dossier, contact qui le range, nombre de contenus) ; un clic ouvre le dossier du contact.
  if (comptable) {
    const colonnes: readonly ColonneDuTableau<(typeof dossiers)[number]>[] = [
      { cle: 'dossier', titre: 'Dossier', poids: 2.5, valeur: (d) => d.dossier.nom },
      { cle: 'contact', titre: 'Contact', poids: 2.5, valeur: (d) => d.contact?.nom ?? '' },
      {
        cle: 'contenus',
        titre: 'Contenus',
        poids: 1.2,
        aligne: 'centre',
        valeur: (d) => nombreDeContenus(d.entree as Controle, d.dossier.id),
      },
    ];
    return (
      <GroupeAccueil titre={T.groupe}>
        <TableauDeDonnees
          integre
          colonnes={colonnes}
          lignes={dossiers}
          cleDeLaLigne={(d) => `${d.entree.id}-${d.dossier.id}`}
          tri={{ cle: 'dossier' }}
          vide={T.aucun}
          onLigne={(d) => d.contact && ouvrir(fiches.dossier(d.contact.cle, d.dossier.id))}
        />
      </GroupeAccueil>
    );
  }

  return (
    <GroupeAccueil titre={T.groupe}>
      <BlocLignes>
        {dossiers.length === 0 ? <Text style={commonStyles.mutedItalic}>{T.aucun}</Text> : null}
        {dossiers.map(({ entree, dossier, contact }) => (
          <ListRow
            key={`${entree.id}-${dossier.id}`}
            title={dossier.nom}
            subtitle={[
              contact?.nom,
              TEXTES.production.lieux.groupement.dossiers.contenus(
                nombreDeContenus(entree as Controle, dossier.id),
              ),
            ]
              .filter(Boolean)
              .join(' · ')}
            icone="folder"
            onPress={() => contact && ouvrir(fiches.dossier(contact.cle, dossier.id))}
          />
        ))}
      </BlocLignes>
    </GroupeAccueil>
  );
}
