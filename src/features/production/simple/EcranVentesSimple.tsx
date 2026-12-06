import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { VentesSimpleEtape, libelleDuChoixVentes } from '@/features/production/simple/VentesSimple';
import { EcranSimple } from '@/shared/components/EcranSimple';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.production.ventesSimple;

/** L'adresse du choix des catégories. Une catégorie est `…/ventes-simple/fromage`, sa nouvelle vente `…/ventes-simple/fromage/nouvelle`. */
const CHEMIN = '/ferme/documents/vente';

/** « Gestion des ventes » : le choix des catégories (l'adresse sans catégorie). */
export default function EcranVentesSimple() {
  const router = useRouter();
  return (
    <EcranSimple titre={T.titreChoix}>
      <View style={{ flex: 1 }}>
        <VentesSimpleEtape
          choix={null}
          nouvelle={false}
          onChoisir={(c) => router.push(`${CHEMIN}/${c}` as never)}
          onNouvelle={() => undefined}
          onRetour={() => undefined}
        />
      </View>
    </EcranSimple>
  );
}

/** Une catégorie (`…/ventes-simple/[cle]`) : son historique, avec « Nouvelle vente ». */
export function EcranVentesProduit() {
  const router = useRouter();
  const { cle } = useLocalSearchParams<{ cle: string }>();
  const choix = cle ?? '';
  return (
    <EcranSimple titre={`${T.titreVentes} · ${libelleDuChoixVentes(choix)}`}>
      <View style={{ flex: 1 }}>
        <VentesSimpleEtape
          choix={choix}
          nouvelle={false}
          onChoisir={() => undefined}
          onNouvelle={() => router.push(`${CHEMIN}/${choix}/nouvelle` as never)}
          onRetour={() => router.dismissTo(CHEMIN as never)}
        />
      </View>
    </EcranSimple>
  );
}

/** Une nouvelle vente d'une catégorie (`…/ventes-simple/[cle]/nouvelle`). */
export function EcranVentesNouvelle() {
  const router = useRouter();
  const { cle } = useLocalSearchParams<{ cle: string }>();
  const choix = cle ?? '';
  return (
    <EcranSimple titre={`${T.titreVentes} · ${libelleDuChoixVentes(choix)}`}>
      <View style={{ flex: 1 }}>
        <VentesSimpleEtape
          choix={choix}
          nouvelle
          onChoisir={() => undefined}
          onNouvelle={() => undefined}
          onRetour={() => router.dismissTo(`${CHEMIN}/${choix}` as never)}
        />
      </View>
    </EcranSimple>
  );
}
