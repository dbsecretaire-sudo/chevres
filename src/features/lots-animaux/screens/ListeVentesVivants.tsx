import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { BlocLignes } from '@/shared/components/BlocListe';
import { EmptyState } from '@/shared/components/EmptyState';
import { Fab } from '@/shared/components/Fab';
import { ListRow } from '@/shared/components/ListRow';
import { TableauVentesVivants } from '@/features/lots-animaux/components/TableauxDesDeparts';
import { useDispositionComptable } from '@/shared/hooks/useDispositionComptable';
import { Screen } from '@/shared/components/ScreenList';
import {
  nombreDAnimauxDeLaVente,
  titreDeLaVenteVivants,
  ventesVivantesDeLaComptabilite,
  type VenteVivanteComptable,
} from '@/features/lots-animaux/services/ventesVivants';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { listToutesVentes } from '@/features/comptabilite/repository/ventes';
import { listTousLesAnimauxDeLEspece } from '@/features/cheptel/repository/chevres';
import { lireArchiveStock } from '@/features/stock/repository';
import { ROUTES } from '@/shared/constants/routes';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.exploitation.ventesVivants;

/**
 * Les ventes d'animaux vivants, de la plus récente à la plus ancienne (le jour, les animaux, le document de circulation). Y figurent aussi les
 * ventes de la comptabilité qui portent des animaux vivants (en lecture seule : un appui ouvre la vente de la comptabilité).
 * « Nouvelle vente » ouvre l'assistant (les animaux, le document de circulation à générer puis à téléverser, puis la vente elle-même).
 */
export default function ListeVentesVivants() {
  const router = useRouter();
  const { settings } = useAppSettings();
  // Le poste de comptabilité (Windows, affichage sobre) montre les ventes en tableau.
  const comptable = useDispositionComptable();
  const [delaComptabilite, setDeLaComptabilite] = useState<VenteVivanteComptable[]>([]);
  const duRegistre = settings.exploitation?.ventesVivants ?? [];
  // Les identifiants des départs enregistrés : une vente de la comptabilité faite depuis l'un d'eux n'est pas reprise deux fois.
  const cleDuRegistre = duRegistre.map((v) => v.id).join(',');
  useFocusEffect(
    useCallback(() => {
      const idsDuRegistre = cleDuRegistre ? cleDuRegistre.split(',') : [];
      Promise.all([listToutesVentes(), lireArchiveStock(), listTousLesAnimauxDeLEspece()])
        .then(([ventes, archive, animaux]) => {
          const boucles = new Map(animaux.map((a) => [a.id, a.numeroBoucle]));
          setDeLaComptabilite(ventesVivantesDeLaComptabilite(ventes, archive, (id) => boucles.get(id), idsDuRegistre));
        })
        .catch(() => setDeLaComptabilite([]));
    }, [cleDuRegistre]),
  );
  const idsDeLaComptabilite = new Set(delaComptabilite.map((v) => v.id));
  const ventes = [...duRegistre, ...delaComptabilite].sort((a, b) => b.date.localeCompare(a.date));
  const ouvrir = (id: string) => router.push((idsDeLaComptabilite.has(id) ? ROUTES.ficheVente(id) : ROUTES.venteVivants(id)) as never);
  return (
    <Screen scroll={false}>
      <ScrollView contentContainerStyle={commonStyles.listFab}>
        {ventes.length === 0 ? (
          <EmptyState title={T.aucune} subtitle={T.aucuneAide} />
        ) : comptable ? (
          <TableauVentesVivants ventes={ventes} onOuvrir={(vente) => ouvrir(vente.id)} vide={T.aucune} />
        ) : (
          <BlocLignes>
            {ventes.map((vente) => (
              <ListRow
                key={vente.id}
                title={titreDeLaVenteVivants(vente)}
                subtitle={[T.animaux(nombreDAnimauxDeLaVente(vente)), vente.documentCirculation ? T.documentDepose : T.documentManque].join(' · ')}
                icone="swap-horizontal"
                badge={!vente.documentCirculation}
                onPress={() => ouvrir(vente.id)}
              />
            ))}
          </BlocLignes>
        )}
      </ScrollView>
      <Fab options={[{ label: T.nouvelle, icon: 'add', onPress: () => router.push(ROUTES.lotAbattoirNouveau('vivants') as never) }]} />
    </Screen>
  );
}
