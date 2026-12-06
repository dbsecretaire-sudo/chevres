import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/shared/components/Screen';
import { AncreVisite } from '@/shared/components/AncreVisite';
import { TuileMaquette } from '@/shared/components/TuileMaquette';
import { TuilesDeGroupes } from '@/features/accueil/components/GroupeDeTuiles';
import { SelecteurEspece } from '@/features/etablissements/components/SelecteurEspece';
import { useOuvrir } from '@/shared/navigation/useOuvrir';
import { ROUTES } from '@/shared/constants/routes';
import { useAccueilEnDeuxColonnes } from '@/bureau/colonnes';
import { inventaireAccessible } from '@/features/settings/utils/rubriques';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.comptabilite.accueil;
const G = T.groupes;

/**
 * L'onglet Comptabilité, en tuiles : les écritures (les ventes et les factures) avec l'inventaire ; la fiscalité, qui ouvre directement sa page ;
 * le pilotage (trésorerie, rentabilité, TVA) ; les comptes du plan comptable ; enfin la technique (réglages). Depuis ces écrans, la flèche de retour
 * ramène ici.
 */
export default function AccueilComptabilite() {
  const ouvrir = useOuvrir();
  // Deux colonnes : le menu est déjà à gauche, la colonne de droite montre les écritures.
  const redirection = useAccueilEnDeuxColonnes(ROUTES.COMPTABILITE_LISTE);
  if (redirection) return redirection;
  type Rubrique = {
    cle: string;
    titre: string;
    aide?: string;
    icone: keyof typeof Ionicons.glyphMap;
    route: string;
  };
  /** Les écritures, avec l'inventaire de l'exploitation. */
  const ecritures: Rubrique[] = [
    { cle: 'ecritures', titre: T.ecritures, icone: 'list', route: ROUTES.COMPTABILITE_LISTE },
    ...(inventaireAccessible()
      ? [
          {
            cle: 'inventaire',
            titre: T.inventaire.titre,
            aide: T.inventaire.aide,
            icone: 'clipboard' as const,
            route: ROUTES.COMPTABILITE_INVENTAIRE,
          },
        ]
      : []),
  ];
  /** La fiscalité : une page seule, sa tuile ouvre la page directement. */
  const fiscalite: Rubrique = {
    cle: 'fiscalite',
    titre: TEXTES.comptabilite.fiscalite.titre,
    aide: T.declarationsAide,
    icone: 'receipt',
    route: ROUTES.FISCALITE,
  };
  const pilotage: Rubrique[] = [
    {
      cle: 'tresorerie',
      titre: T.tresorerie.titre,
      aide: T.tresorerie.aide,
      icone: 'wallet',
      route: ROUTES.COMPTABILITE_TRESORERIE,
    },
    {
      cle: 'rentabilite',
      titre: T.rentabilite.titre,
      aide: T.rentabilite.aide,
      icone: 'trending-up',
      route: ROUTES.RENTABILITE,
    },
    { cle: 'tva', titre: T.tva.titre, aide: T.tva.aide, icone: 'pricetag', route: ROUTES.TVA },
    { cle: 'bilans', titre: 'Bilans', aide: 'Bilan annuel, rentabilité, export', icone: 'stats-chart', route: ROUTES.rubrique('bilans') },
  ];
  /** Les comptes et les véhicules : le plan comptable, les comptes, et la flotte (les véhicules et leurs assurances). */
  const comptesEtVehicules: Rubrique[] = [
    {
      cle: 'comptes',
      titre: TEXTES.settings.reglages.comptesPcg,
      aide: TEXTES.settings.reglages.aideComptesPcg,
      icone: 'list',
      route: ROUTES.COMPTES_PCG,
    },
    { cle: 'plan', titre: TEXTES.comptesPcg.planGeneral.titre, icone: 'book', route: ROUTES.PLAN_COMPTABLE },
  ];
  const technique: Rubrique[] = [
    {
      cle: 'reglages',
      titre: T.reglages.titre,
      aide: T.reglages.aide,
      icone: 'settings',
      route: ROUTES.COMPTABILITE_REGLAGES,
    },
  ];
  const groupes = [
    { titre: G.pilotage, lignes: pilotage },
    { titre: 'Comptes PCG', lignes: comptesEtVehicules },
    { titre: G.technique, lignes: technique },
  ];
  return (
    <Screen>
      <SelecteurEspece />
      {/* Chaque groupe est un titre et ses tuiles, en deux colonnes (comme la page Visites) ; la fiscalité est une tuile directe, dans la même grille.
          Les écritures et l'inventaire, au-dessus, disparaissent quand un titre est ouvert (il reste alors seul à l'écran). */}
      <TuilesDeGroupes
        enTete={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {ecritures.map((l) => (
              <AncreVisite key={l.cle} id={`rubrique:${l.route}`} style={{ width: '48%' }}>
                <TuileMaquette
                  variante="avance"
                  large
                  libelle={l.titre}
                  detail={l.aide}
                  icone={(couleur) => <Ionicons name={l.icone} size={32} color={couleur} />}
                  onPress={() => ouvrir(l.route)}
                />
              </AncreVisite>
            ))}
          </View>
        }
        groupes={groupes
          .filter((g) => g.lignes.length > 0)
          .map((groupe) => ({
            titre: groupe.titre,
            icone: groupe.lignes[0].icone,
            tuiles: groupe.lignes.map((l) => ({
              cle: l.cle,
              titre: l.titre,
              aide: l.aide,
              icone: l.icone,
              ancre: `rubrique:${l.route}`,
              onPress: () => ouvrir(l.route),
            })),
          }))}
        directes={[
          {
            cle: fiscalite.cle,
            titre: fiscalite.titre,
            aide: fiscalite.aide,
            icone: fiscalite.icone,
            onPress: () => ouvrir(fiscalite.route),
          },
        ]}
      />
    </Screen>
  );
}
