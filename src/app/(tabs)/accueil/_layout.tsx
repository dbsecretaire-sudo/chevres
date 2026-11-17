import { Stack } from 'expo-router';
import { enteteApplication } from '@/features/accueil/shell/optionsEnTete';
import { enteteBureau } from '@/bureau/FlecheRetourBureau';
import { ecranParEspeceSauf } from '@/features/etablissements/components/EcranParEspece';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { optionsDuLieu } from '@/features/accueil/services/titreDuLieu';
import { enteteDuBatiment } from '@/shared/components/EnteteBatiment';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';

/** Les tuiles de l'accueil qui ouvrent une page : leur adresse commence par « accueil ». */
export default function AccueilLayout() {
  // Se réaffiche au changement d'espèce : les titres lisent le vocabulaire de l'espèce active.
  useEtablissement();
  return (
    <Stack
      // Les pages de la Ferme, de la Comptabilité et les rappels gèrent l'espèce elles-mêmes ou n'en dépendent pas ; les autres se rechargent à son changement.
      screenLayout={ecranParEspeceSauf('ferme', 'comptabilite', 'dossier-pac', 'rappels', 'rappels-historique')}
      screenOptions={{
        ...enteteApplication(),
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.blanc,
        headerTitleStyle: { fontWeight: '700' },
        headerLeft: enteteBureau(),
      }}
    >
      <Stack.Screen name="ferme" options={{ title: TEXTES.commun.general.ferme }} />
      <Stack.Screen name="dossier-pac" options={{ title: TEXTES.cheptel.accueil.lignes.dossierPac.titre }} />
      <Stack.Screen name="flotte" options={{ title: TEXTES.flotte.titre }} />
      <Stack.Screen name="comptabilite" options={{ title: TEXTES.commun.general.comptabilite }} />
      {/* Même titre et même bouton que la page d'un lieu de la ferme (voir ferme/atelier), avec la fléche du bâtiment. */}
      <Stack.Screen name="lieu" options={optionsDuLieu} />
      <Stack.Screen name="lieu/[lieu]" options={optionsDuLieu} />
      <Stack.Screen name="lieu/[lieu]/contact/[id]" options={{ title: TEXTES.contacts.titreFiche, headerLeft: enteteDuBatiment() }} />
      <Stack.Screen name="lieu/[lieu]/facture/[id]" options={{ title: TEXTES.commun.general.facture, headerLeft: enteteDuBatiment() }} />
      <Stack.Screen name="lieu/[lieu]/vente/[id]" options={{ title: TEXTES.commun.general.vente, headerLeft: enteteDuBatiment() }} />
      <Stack.Screen name="rappels" options={{ title: TEXTES.rappels.titre }} />
      <Stack.Screen name="rappels-historique" options={{ title: TEXTES.rappels.historique.titre }} />
    </Stack>
  );
}
