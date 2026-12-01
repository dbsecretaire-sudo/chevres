import { Stack } from 'expo-router';
import { enteteApplication } from '@/features/accueil/shell/optionsEnTete';
import { enteteBureau } from '@/bureau/FlecheRetourBureau';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';
import { ecranParEspeceSauf } from '@/features/etablissements/components/EcranParEspece';
import { useAccordDesLots } from '@/features/lots-animaux/hooks/useAccordDesLots';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';

/** La ferme : ses sous-routes (atelier, commerce, gestion, documents) s'ouvrent dans cette pile. Les titres sont ceux des pages reprises. */
export default function FermeLayout() {
  // Comme le cheptel : les titres lisent l'espèce active, et les lots d'accord avec le cheptel sont chargés dès l'ouverture de la Ferme.
  useEtablissement();
  useAccordDesLots();
  return (
    <Stack
      // Les écrans à sélecteur d'espèce (l'accueil, le bilan, les naissances, les réglages) gèrent eux-mêmes l'espèce ; les autres se rechargent à son changement.
      screenLayout={ecranParEspeceSauf('index', 'gestion/bilan', 'historique', 'naissances', 'gestion/reglages')}
      screenOptions={{
        ...enteteApplication(),
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.blanc,
        headerTitleStyle: { fontWeight: '700' },
        headerLeft: enteteBureau(),
      }}
    >
      <Stack.Screen name="index" options={{ title: TEXTES.commun.general.ferme }} />
      {/* L'Atelier a sa propre pile, avec son bandeau : celle de la Ferme n'en affiche pas un second par-dessus. */}
      <Stack.Screen name="atelier" options={{ headerShown: false }} />
      <Stack.Screen name="naissances" options={{ title: TEXTES.navigation.layout.naissances }} />
      <Stack.Screen name="historique" options={{ title: 'Décès' }} />
      <Stack.Screen name="repertoire-naissances" options={{ title: 'Répertoire des naissances' }} />
      <Stack.Screen name="atelier/terrain" options={{ title: TEXTES.accueil.ferme.terrain.titres.troupeau }} />
      <Stack.Screen name="atelier/scan-lot-simple" options={{ title: TEXTES.accueil.ferme.terrain.tuiles.scanLot }} />
      <Stack.Screen name="atelier/lait-du-jour" options={{ title: TEXTES.stock.laitJour.ajouter }} />
      <Stack.Screen name="atelier/stocks" options={{ title: TEXTES.comptabilite.accueil.inventaire.stocks }} />
      <Stack.Screen name="atelier/recettes" options={{ title: TEXTES.production.recettes.page.titre }} />
      <Stack.Screen name="atelier/lots-simple" options={{ title: TEXTES.production.lots.fromages }} />
      <Stack.Screen name="commerce/commandes" options={{ title: TEXTES.commercial.commandes.titre }} />
      <Stack.Screen
        name="commerce/commandes/[id]"
        options={({ route }) => ({
          title: (route.params as { id?: string } | undefined)?.id
            ? TEXTES.commercial.commandes.titre
            : TEXTES.commercial.commande.titreNouvelle,
        })}
      />
      <Stack.Screen name="commerce/commandes/nouvelle" options={{ title: TEXTES.commercial.commande.titreNouvelle }} />
      <Stack.Screen name="commerce/viande" options={{ title: TEXTES.production.viande.titre }} />
      <Stack.Screen name="commerce/viande/chevre/[id]" options={{ title: TEXTES.navigation.layout.ficheChevre }} />
      <Stack.Screen name="commerce/viande/vente/[id]" options={{ title: TEXTES.commun.general.vente }} />
      <Stack.Screen name="gestion/reglages" options={{ title: TEXTES.cheptel.reglages.titre }} />
      <Stack.Screen name="gestion/bilan" options={{ title: TEXTES.commun.general.bilanAnnuel }} />
      <Stack.Screen name="gestion/lots" options={{ title: TEXTES.cheptel.lots.titre }} />
      <Stack.Screen name="gestion/lait" options={{ title: TEXTES.production.accueil.productionLait.titre }} />
      <Stack.Screen name="documents/administratif" options={{ title: TEXTES.identification.titre }} />
      <Stack.Screen name="documents/dossier-pac" options={{ title: TEXTES.cheptel.accueil.lignes.dossierPac.titre }} />
      <Stack.Screen name="documents/imprimer/etiquettes" options={{ title: TEXTES.accueil.ferme.terrain.tuiles.etiquettes }} />
      <Stack.Screen name="documents/imprimer/accueil-public" options={{ title: TEXTES.commercial.agritourisme.accueilPublic.titre }} />
      <Stack.Screen name="documents/envoyer/export" options={{ title: TEXTES.settings.reglages.export }} />
      <Stack.Screen name="documents/envoyer/sauvegarde" options={{ title: TEXTES.settings.reglages.sauvegardeLocale }} />
    </Stack>
  );
}
