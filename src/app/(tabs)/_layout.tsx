import { enteteApplication } from '@/features/accueil/shell/optionsEnTete';
import { BarreDuBas } from '@/features/accueil/shell/BarreDuBas';
import { Tabs, useSegments } from 'expo-router';
import { EcranErreur } from '@/shared/components/EcranErreur';
import { effacerOrigine } from '@/shared/navigation/origineRetour';
import { quitterRetour, useRetourContexte } from '@/shared/navigation/contexteRetour';
import { useBarreAjoutBleue } from '@/shared/navigation/barreAjout';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { HeaderBackTo } from '@/shared/components/HeaderBackTo';
import { ROUTES } from '@/shared/constants/routes';
import { ecranParEspeceSauf } from '@/features/etablissements/components/EcranParEspece';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { EtablissementHeaderButton } from '@/features/etablissements/components/EtablissementHeaderButton';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';
import { MenuDeLaFenetre } from '@/bureau/MenuDeLaFenetre';
import { EnDeuxColonnes } from '@/bureau/EnDeuxColonnes';
import { afficheBureau, afficheTablette } from '@/shared/utils/affichage';
import { colonneCentree } from '@/shared/theme/miseEnPage';
import { SynchronisationAutomatique } from '@/features/sync/SynchronisationAutomatique';
import { ExigerConnexion } from '@/features/sync/ExigerConnexion';
import { useRole } from '@/features/roles/context/RoleContext';
import { ROLE } from '@/shared/constants/roles';
import { titreDeLaRubrique } from '@/features/accueil/rubriques/rubriquesDuPlus';
import { MenuCategoriesContact } from '@/features/contacts/components/MenuCategoriesContact';

/** Les pages (cachées de la barre) qui font partie de l'Organisation : son onglet y reste en couleur. */
const PAGES_ORGANISATION = [
  'reglages',
  'organisation-',
  'export-donnees',
  'pdf-donnees',
  'sauvegarde-locale',
  'copies-automatiques',
  'google-drive',
  'structure-dossiers',
  'informations-exploitation',
  'documents-identification',
  'document-identification',
];

function Onglets() {
  const segments: string[] = useSegments();
  // Les pages de la rubrique Plus sont sous /plus : la page ouverte est alors le segment qui suit.
  const page = segments[1] === 'plus' && segments[2] ? segments[2] : (segments[1] ?? '');
  const retourContexte = useRetourContexte();
  // Pendant un ajout, la barre est bleue : les onglets gardent alors les couleurs de la barre, pas celles de leur page.
  const barreBleue = useBarreAjoutBleue();
  // Les écrans de santé font partie du cheptel : son onglet y reste en couleur.
  const dansSante = page === 'sante' && !barreBleue;
  // Un écran de la comptabilité ouvert depuis l'Organisation : c'est l'onglet Organisation qui reste en couleur.
  const depuisOrganisation =
    retourContexte !== null && !/^\/(ferme|cheptel)/.test(retourContexte) && page !== 'sante' && !barreBleue;
  const dansOrganisation =
    !barreBleue && (depuisOrganisation || PAGES_ORGANISATION.some((p) => page.startsWith(p)));
  // Se réaffiche au changement d'espèce : les titres lisent le vocabulaire de l'espèce active.
  useEtablissement();
  // L'accueil « ferme » (un élevage) a ses propres boutons : la barre d'icônes du bas y est masquée, elle revient sur les autres écrans.
  // L'accueil de la ferme, en images, est le seul accueil.
  const accueilFerme = true;
  return (
    <Tabs
      // La flèche (ou le retour du téléphone) ramène à l'onglet d'où l'on vient, pas toujours à l'accueil.
      backBehavior="history"
      // Sous les onglets, le bandeau de la ferme : en bas de chaque page, sous le pouce.
      tabBar={(props) => <BarreDuBas {...props} />}
      screenListeners={{
        tabPress: () => {
          quitterRetour();
          effacerOrigine();
        },
      }}
      screenLayout={ecranParEspeceSauf(
        'cheptel',
        'sante',
        'ferme',
        'commercial',
        'comptabilite',
        'index',
      )}
      screenOptions={{
        // Sur le téléphone : le bandeau de la ferme à la place de l'en-tête de navigation.
        ...enteteApplication(),
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        // Chaque icône garde son nom dessous : l'onglet se reconnaît sans deviner le dessin.
        tabBarShowLabel: true,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        // Dans la version Windows, les menus de la barre du haut remplacent la barre d'icônes du bas.
        // Sur le téléphone, la barre a la hauteur de son icône et de son nom (la barre de navigation du système est sous le bandeau, plus bas).
        tabBarStyle: afficheBureau() ? { display: 'none' } : { height: 60 },
        // Sur la tablette, chaque page tient dans la colonne centrée ; la barre du bas, elle, prend toute la largeur.
        sceneStyle: afficheTablette() ? colonneCentree : undefined,
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.blanc,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: TEXTES.navigation.layout.accueil,
          // L'accueil n'a plus d'onglet : la maison du bandeau, présent sur chaque page, y ramène.
          href: null,
          // Sous Windows, l'accueil classique (sans la ferme) garde son en-tête avec le nom de l'établissement.
          ...(afficheBureau() ? { header: undefined } : {}),
          headerRight: () => <EtablissementHeaderButton />,
          // L'accueil « ferme » (téléphone comme Windows) n'a pas d'en-tête : le nom de l'établissement y est une carte, pour gagner de la hauteur.
          headerShown: !accueilFerme,
          tabBarStyle: accueilFerme ? { display: 'none' } : afficheBureau() ? { display: 'none' } : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="cheptel"
        options={{
          title: TEXTES.commun.general.ferme,
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="paw"
              size={size}
              color={
                dansSante ? colors.primary : barreBleue && page === 'sante' ? colors.ajoutIconActif : color
              }
            />
          ),
        }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate('cheptel', { screen: 'index' });
          },
        })}
      />
      {/* Le volet commercial d'un élevage : ventes et clients, tarifs, commandes et livraisons, circuits de vente. */}
      <Tabs.Screen
        name="commercial"
        options={{
          title: TEXTES.commercial.titre,
          headerShown: false,
          tabBarIcon: ({ color, size }) => <Ionicons name="cart" size={size} color={color} />,
        }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate('commercial', { screen: 'index' });
          },
        })}
      />
      {/* La santé (alimentation, visites, contrôles) s'ouvre depuis l'en-tête du Cheptel : l'onglet du Cheptel y reste en couleur. */}
      <Tabs.Screen name="sante" options={{ href: null, headerShown: false }} />
      {/* La base « ferme » : ses pages (atelier, commerce, gestion, documents) sont des sous-routes, sans onglet propre. */}
      <Tabs.Screen name="ferme" options={{ href: null, headerShown: false }} />
      {/* Les pages ouvertes d'une tuile de l'accueil (le Dossier PAC) : leur propre pile, sans onglet. */}
      <Tabs.Screen name="accueil" options={{ href: null, headerShown: false }} />
      <Tabs.Screen name="compte" options={{ href: null, title: 'Mon compte' }} />
      {/* La rubrique « Plus » : la page qui regroupe ce qui ne tient pas dans la barre du bas. */}
      <Tabs.Screen name="plus" options={{ title: 'Plus' }} />
      {/* Une page de rubrique du mode avancé (les listes du « Plus », le mouvement des chèvres) : son titre vient de la rubrique ouverte. */}
      <Tabs.Screen
        name="rubrique/[nom]"
        options={({ route }) => {
          const nom = (route.params as { nom?: string } | undefined)?.nom;
          return {
            href: null,
            title: titreDeLaRubrique(nom),
            // Documents et Commerce s'ouvrent depuis la Ferme : la flèche y revient.
            ...(nom === 'documents' || nom === 'commerce' ? { headerLeft: () => <HeaderBackTo to={ROUTES.CHEPTEL} /> } : {}),
          };
        }}
      />
      {/* La rubrique « Contacts » : clients, fournisseurs, intervenants, abattoir et équarrissage. */}
      <Tabs.Screen name="contacts" options={{ title: TEXTES.contacts.titre, headerRight: () => <MenuCategoriesContact /> }} />
      {/* Les catégories de contact : celles des recettes (clients) et celles des dépenses (fournisseurs). La flèche revient aux contacts. */}
      {[
        ['contacts/categories-recettes', TEXTES.settings.reglages.sectionCategoriesClient, ROUTES.CONTACTS_ACCUEIL],
        ['contacts/categories-depenses', TEXTES.settings.reglages.sectionCategoriesTiers, ROUTES.CONTACTS_ACCUEIL],
      ].map(([name, title, retour]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            href: null,
            title,
            headerLeft: () => <HeaderBackTo to={retour} />,
          }}
        />
      ))}
      {/* La rubrique « Visites » : le tourisme, séparé des ventes et des contacts. Elle est dans Plus sur le téléphone. */}
      <Tabs.Screen name="visites" options={{ title: 'Visites' }} />
      <Tabs.Screen
        name="comptabilite"
        options={{
          title: TEXTES.commun.general.comptabilite,
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calculator" size={size} color={depuisOrganisation ? colors.textMuted : color} />
          ),
        }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate('comptabilite', { screen: 'index' });
          },
        })}
      />
      <Tabs.Screen
        name="reglages"
        options={{
          title: TEXTES.navigation.layout.reglages,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="sitemap-outline"
              size={size}
              color={dansOrganisation ? colors.primary : color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="didacticiel"
        options={{
          href: null,
          title: TEXTES.didacticiel.titre,
          // Destination fixe : on revient toujours à l'Accueil, d'où l'écran est ouvert.
          headerLeft: () => <HeaderBackTo to="/" />,
        }}
      />
      <Tabs.Screen
        name="rappels"
        options={{
          href: null,
          title: TEXTES.rappels.titre,
        }}
      />
      <Tabs.Screen
        name="rappels-historique"
        options={{
          href: null,
          title: TEXTES.rappels.historique.titre,
          // Destination fixe : on revient toujours à l'Accueil, d'où l'écran est ouvert.
          headerLeft: () => <HeaderBackTo to="/" />,
        }}
      />
      {/* L'administration (les comptes), sous la rubrique Plus. Les saisies à valider ont leur page, puis son historique (la flèche y revient). */}
      <Tabs.Screen name="plus/administration" options={{ href: null, title: 'Administrations' }} />
      <Tabs.Screen name="plus/saisies-a-valider" options={{ href: null, title: 'Saisies à valider' }} />
      <Tabs.Screen
        name="plus/administration-historique"
        options={{
          href: null,
          title: 'Historique des saisies',
          // Destination fixe : on revient aux saisies à valider, d'où l'écran est ouvert.
          headerLeft: () => <HeaderBackTo to="/plus/saisies-a-valider" />,
        }}
      />
      {/* Les pages de l'organisation : une par rubrique, puis les écrans de chaque rubrique (la flèche remonte d'un niveau). */}
      {[
        ['organisation-etablissement', TEXTES.settings.reglages.sectionEtablissement, ROUTES.REGLAGES],
        ['organisation-tiers', TEXTES.settings.reglages.sectionTiers, ROUTES.REGLAGES],
        ['organisation-listes', TEXTES.settings.listesChoix.titre, ROUTES.REGLAGES],
        ['organisation-donnees', TEXTES.settings.reglages.sectionDonnees, ROUTES.REGLAGES],
        ['organisation-regles', TEXTES.settings.reglages.sectionRegles, ROUTES.REGLAGES],
        ['export-donnees', TEXTES.settings.reglages.export, ROUTES.ORGANISATION_DONNEES],
        ['pdf-donnees', TEXTES.settings.reglages.pdf, ROUTES.ORGANISATION_DONNEES],
        ['sauvegarde-locale', TEXTES.settings.reglages.sauvegardeLocale, ROUTES.ORGANISATION_DONNEES],
        ['copies-automatiques', TEXTES.settings.reglages.copiesAutomatiques.titre, ROUTES.SAUVEGARDE_LOCALE],
        ['google-drive', TEXTES.settings.reglages.googleDrive, ROUTES.ORGANISATION_DONNEES],
      ].map(([name, title, retour]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            href: null,
            title,
            headerLeft: () => <HeaderBackTo to={retour} />,
          }}
        />
      ))}
      {/* Les pages de la rubrique Plus (sous /plus) : cachées de la barre, leur flèche revient à Plus, à l'accueil ou à l'Organisation. */}
      {[
        ['plus/reglages', TEXTES.navigation.layout.reglages, '/plus'],
        ['plus/didacticiel', TEXTES.didacticiel.titre, '/'],
        ['plus/informations-exploitation', TEXTES.commun.general.informationsDeLExploitation, '/'],
        ['plus/organisation-etablissement', TEXTES.settings.reglages.sectionEtablissement, ROUTES.REGLAGES],
        ['plus/organisation-tiers', TEXTES.settings.reglages.sectionTiers, ROUTES.REGLAGES],
        ['plus/organisation-listes', TEXTES.settings.listesChoix.titre, ROUTES.REGLAGES],
        ['plus/organisation-donnees', TEXTES.settings.reglages.sectionDonnees, ROUTES.REGLAGES],
        ['plus/organisation-regles', TEXTES.settings.reglages.sectionRegles, ROUTES.REGLAGES],
        ['plus/pdf-donnees', TEXTES.settings.reglages.pdf, ROUTES.ORGANISATION_DONNEES],
        ['plus/copies-automatiques', TEXTES.settings.reglages.copiesAutomatiques.titre, ROUTES.SAUVEGARDE_LOCALE],
        ['plus/google-drive', TEXTES.settings.reglages.googleDrive, ROUTES.ORGANISATION_DONNEES],
      ].map(([name, title, retour]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            href: null,
            title,
            headerLeft: () => <HeaderBackTo to={retour} />,
          }}
        />
      ))}
      {/* L'agritourisme, sous Plus : les visites, les formules et l'accueil du public. Leur flèche revient aux Visites. */}
      <Tabs.Screen
        name="plus/visite"
        options={({ route }) => ({
          href: null,
          title: (route.params as { id?: string } | undefined)?.id
            ? TEXTES.commercial.agritourisme.visite.titre
            : TEXTES.commercial.agritourisme.visite.titreNouvelle,
          headerLeft: () => <HeaderBackTo to="/plus" />,
        })}
      />
      <Tabs.Screen
        name="plus/formule"
        options={({ route }) => ({
          href: null,
          title: (route.params as { id?: string } | undefined)?.id
            ? TEXTES.commercial.agritourisme.formule.titre
            : TEXTES.commercial.agritourisme.formule.titreNouvelle,
          headerLeft: () => <HeaderBackTo to="/plus" />,
        })}
      />
      {[
        ['plus/visite-simple', TEXTES.accueil.ferme.terrain.tuiles.nouvelleVisite],
        ['plus/visites-simple', TEXTES.accueil.ferme.terrain.tuiles.visites],
        ['plus/formules-simple', TEXTES.accueil.ferme.terrain.tuiles.formules],
        ['plus/accueil-public-simple', TEXTES.accueil.ferme.terrain.tuiles.cadreReglementaire],
        ['plus/accueil-public', TEXTES.commercial.agritourisme.accueilPublic.titre],
        ['plus/agritourisme', TEXTES.commercial.accueil.visitesAgri.titre],
        ['plus/formules', TEXTES.commercial.agritourisme.listeFormules.titre],
        ['plus/groupes', 'Groupes'],
        ['plus/ventes', TEXTES.commercial.ventes.titre],
      ].map(([name, title]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ href: null, title, headerLeft: () => <HeaderBackTo to="/plus" /> }}
        />
      ))}
      {/* Les fiches ouvertes depuis une liste garde l'adresse de la liste : agritourisme, formules, ventes et contacts. */}
      <Tabs.Screen
        name="plus/agritourisme/[id]"
        options={({ route }) => ({
          href: null,
          title: (route.params as { id?: string } | undefined)?.id
            ? TEXTES.commercial.agritourisme.visite.titre
            : TEXTES.commercial.agritourisme.visite.titreNouvelle,
          headerLeft: () => <HeaderBackTo to="/plus/agritourisme" />,
        })}
      />
      <Tabs.Screen
        name="plus/formules/[id]"
        options={({ route }) => ({
          href: null,
          title: (route.params as { id?: string } | undefined)?.id
            ? TEXTES.commercial.agritourisme.formule.titre
            : TEXTES.commercial.agritourisme.formule.titreNouvelle,
          headerLeft: () => <HeaderBackTo to="/plus/formules" />,
        })}
      />
      <Tabs.Screen
        name="plus/ventes/vente/[id]"
        options={{ href: null, title: TEXTES.commun.general.vente, headerLeft: () => <HeaderBackTo to="/plus/ventes" /> }}
      />
      <Tabs.Screen
        name="plus/ventes/visite/[id]"
        options={({ route }) => ({
          href: null,
          title: (route.params as { id?: string } | undefined)?.id
            ? TEXTES.commercial.agritourisme.visite.titre
            : TEXTES.commercial.agritourisme.visite.titreNouvelle,
          headerLeft: () => <HeaderBackTo to="/plus/ventes" />,
        })}
      />
      <Tabs.Screen
        name="contacts/[id]"
        options={{ href: null, title: TEXTES.contacts.titreFiche, headerLeft: () => <HeaderBackTo to="/contacts" /> }}
      />
      <Tabs.Screen
        name="documents-identification"
        options={{
          href: null,
          title: TEXTES.identification.titre,
          // On revient toujours à Mon établissement, d'où la liste est ouverte.
          headerLeft: () => <HeaderBackTo to={ROUTES.ORGANISATION_ETABLISSEMENT} />,
        }}
      />
      <Tabs.Screen
        name="document-identification"
        options={{
          href: null,
          title: TEXTES.identification.titre,
          // Un document revient à la liste des documents d'identification.
          headerLeft: () => <HeaderBackTo to={ROUTES.DOCUMENTS_IDENTIFICATION} />,
          // (La liste elle-même revient aux Documents, voir parentDeLaPage.)
        }}
      />
      <Tabs.Screen
        name="informations-exploitation"
        options={{
          href: null,
          title: TEXTES.commun.general.informationsDeLExploitation,
          // Destination fixe : on revient toujours à l'Accueil, d'où l'écran est ouvert.
          headerLeft: () => <HeaderBackTo to="/" />,
        }}
      />
    </Tabs>
  );
}

/** Dans la version Windows : la barre de menus en haut, et deux colonnes (menu de la rubrique à gauche, écran à droite) quand la fenêtre est large. */
/** Un écran qui plante montre son erreur (à recopier) au lieu d'une page blanche. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return <EcranErreur error={error} retry={retry} />;
}

export default function TabsLayout() {
  const { role } = useRole();
  // Le mode avancé ne s'ouvre qu'avec le compte de la ferme ; le mode normal (qui n'a pas de compte) reste ouvert, et son argent demande aussi la connexion.
  const onglets = role === ROLE.BERGER ? <Onglets /> : <ExigerConnexion><Onglets /></ExigerConnexion>;
  return (
    <>
      <MenuDeLaFenetre />
      <EnDeuxColonnes>
        {onglets}
      </EnDeuxColonnes>
      {/* La synchronisation sans bouton : une seule fois, pour toute l'application (elle n'affiche rien). */}
      <SynchronisationAutomatique />
    </>
  );
}
