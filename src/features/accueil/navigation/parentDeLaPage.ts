import { estUnEcranDeLaRubrique } from '@/features/accueil/rubriques/rubriquesDuPlus';
import { FAMILLE_CONTROLE } from '@/shared/constants/controles';
import { ROUTES } from '@/shared/constants/routes';

/**
 * Le Précédent du téléphone, pour chaque page : la page d'où l'on vient (la racine de sa rubrique, ou l'accueil pour les lieux de la ferme).
 * C'est une seule règle, lue par la flèche de l'en-tête : une page racine (l'accueil, Chèvres, Atelier, Visites, Plus) n'a pas de Précédent.
 * `lieu` : le paramètre « lieu » d'une page des lieux (la grange, l'animaux…), quand il y en a un.
 */

/** Les pages racines : l'accueil et les rubriques de la barre du bas. L'Atelier n'en est plus une : il s'ouvre depuis la Ferme. */
const PAGES_RACINES: readonly string[] = ['/', '/ferme', '/cheptel', '/comptabilite', '/contacts', '/comptabilite/contacts', '/comptabilite/stocks', '/plus'];

/** Les pages ouvertes depuis les tuiles de l'accueil (Estive, Santé, Partenaires) : leur Précédent est l'accueil. */
const PAGES_DE_L_ACCUEIL: Record<string, string> = {
  // Le Dossier PAC (ex-Estive) est dans les Documents : sa flèche y revient.
  '/cheptel/dossier-pac': '/ferme/documents',
  '/ferme/documents/dossier-pac': '/ferme/documents',
  // Le répertoire des boucles s'ouvre depuis le Dossier PAC : sa flèche y revient.
  '/cheptel/repertoire-boucles': '/ferme/documents/dossier-pac',
  // Les boucles (la fiche d'une boucle, le tableau d'une sorte) reviennent à la liste des boucles des contrôles.
  '/cheptel/boucle-detail': ROUTES.santeControlesOnglet(FAMILLE_CONTROLE.ANIMAUX, FAMILLE_CONTROLE.BOUCLES),
  '/cheptel/boucles-sorte': ROUTES.santeControlesOnglet(FAMILLE_CONTROLE.ANIMAUX, FAMILLE_CONTROLE.BOUCLES),
  '/cheptel/traitements': '/',
  // La flotte est sur l'accueil : sa flèche y revient.
  '/ferme/atelier/flotte': '/',
  // Le Dossier PAC ouvert depuis une tuile de l'accueil revient à l'accueil.
  '/accueil/dossier-pac': '/',
  // Les documents d'identification sont dans Ferme › Documents › Administratif : la liste revient aux Documents, et une fiche à la liste.
  '/documents-identification': '/ferme/documents',
  '/document-identification': '/documents-identification',
  '/commercial/partenaires': '/',
  '/rappels': '/',
  '/rappels-historique': '/rappels',
  '/accueil/rappels': '/',
  '/accueil/ferme': '/',
  '/accueil/flotte': '/',
  '/accueil/comptabilite': '/',
  '/accueil/rappels-historique': '/accueil/rappels',
  // L'historique des saisies revient aux saisies à valider de l'administration.
  '/plus/administration-historique': '/plus/saisies-a-valider',
  '/plus/saisies-a-valider': '/plus',
  // L'Atelier et le Commerce s'ouvrent depuis la page Plus : leur Précédent est le Plus. Les Documents s'ouvrent depuis la Ferme.
  '/ferme/atelier': '/plus',
  '/ferme/documents': '/ferme',
  '/compte': '/plus',
  '/rubrique/commerce': '/ferme',
  '/rubrique/documents': '/ferme',
  '/rubrique/sante': '/ferme',
  // La facture de vente (ses produits regroupés) revient à la liste des écritures, où elle se trouve.
  '/comptabilite/facture-vente': '/comptabilite/liste',
  // Le stock : la structure des listes, l'historique et les statistiques reviennent au stock.
  '/comptabilite/stock-structure': '/comptabilite/stocks',
  '/comptabilite/stock-historique': '/comptabilite/stocks',
  '/comptabilite/stock-statistiques': '/comptabilite/stocks',
  // Une catégorie du stock, et une activité annexe, reviennent au choix des catégories.
  '/comptabilite/stock-categorie': '/comptabilite/stocks',
  '/comptabilite/stock-activite': '/comptabilite/stocks',
  // Les Ventes et les Tarifs sont dans le Commerce : leur Précédent est le groupe « Commerce » des Documents.
  '/plus/ventes': ROUTES.FERME_COMMERCE,
  '/commercial/tarifs': ROUTES.FERME_COMMERCE,
  '/commercial/commandes': ROUTES.FERME_COMMERCE,
  '/commercial/commande': ROUTES.FERME_COMMERCE,
  // La liste des commandes est dans le Commerce ; la fiche d'une commande (ou une nouvelle) revient à la liste.
  '/ferme/documents/commandes': ROUTES.FERME_COMMERCE,
};

/** Les lieux de la ferme qui s'ouvrent depuis l'accueil (les aliments) et ceux qui relèvent du cheptel (les animaux). */
const LIEUX_DE_L_ACCUEIL = ['aliments'];
const LIEUX_DU_CHEPTEL = ['animaux'];
/** Une page de lieu (`/ferme/atelier/lieu/<cle>`, ou sous l'accueil) et, après elle, la fiche d'un élément de ce lieu. */
const PAGE_OU_FICHE_DE_LIEU = /^(\/(?:ferme\/atelier|accueil)\/lieu)\/([^/]+)(\/.*)?$/;

/** Les pages du commercial qui relèvent des Visites ; les autres (ventes, tarifs, commandes, partenaires) sont dans Plus. */
const COMMERCIAL_DES_VISITES = ['/plus/visite', '/plus/visites-simple', '/plus/visite-simple', '/plus/agritourisme', '/plus/formules', '/plus/formule', '/plus/formules-simple', '/plus/accueil-public', '/plus/accueil-public-simple', '/plus/groupes'];

/** La page d'où l'on vient pour une page donnée ; rien pour une page racine. */
export function parentDeLaPage(adresse: string, lieu?: string, famille?: string): string | undefined {
  if (PAGES_RACINES.includes(adresse)) return undefined;
  // La fiche d'une commande, ou une nouvelle, revient à la liste des commandes (son adresse porte l'identifiant).
  if (/^\/ferme\/documents\/commandes\/[^/]+$/.test(adresse)) return ROUTES.COMMERCIAL_COMMANDES;
  // La fiche d'une chèvre ouverte depuis la Viande revient à la Viande.
  if (/^\/ferme\/documents\/viande\/(chevre|vente)\/[^/]+$/.test(adresse)) return ROUTES.PRODUCTION_VIANDE;
  // Les fiches ouvertes depuis les pages d'agritourisme, de ventes et de contacts reviennent à leur liste.
  if (/^\/plus\/agritourisme\/[^/]+$/.test(adresse)) return '/plus/agritourisme';
  if (/^\/plus\/formules\/[^/]+$/.test(adresse)) return '/plus/formules';
  if (/^\/plus\/ventes\/(vente|visite)\/[^/]+$/.test(adresse)) return '/plus/ventes';
  if (/^\/contacts\/[^/]+$/.test(adresse)) return '/contacts';
  // Les analyses (la qualité du lait, la liste d'une catégorie, une analyse) reviennent au registre des analyses ; celles ouvertes des Documents, aux Documents.
  if (adresse.endsWith('/liste') && famille === FAMILLE_CONTROLE.LAITIER && lieu !== 'analyses-lait') return ROUTES.PRODUCTION_REGISTRE_ANALYSES;
  if (adresse === '/ferme/atelier/analyses-produit' || adresse === '/ferme/atelier/analyse-produit') return ROUTES.PRODUCTION_REGISTRE_ANALYSES;
  if (adresse in PAGES_DE_L_ACCUEIL) return PAGES_DE_L_ACCUEIL[adresse];
  // Les pages du Commerce (ventes, commandes, circuits, tarifs, viande) reviennent au Commerce ; celles des Documents, aux Documents.
  if (estUnEcranDeLaRubrique('commerce', adresse, lieu)) return ROUTES.FERME_COMMERCE;
  if (estUnEcranDeLaRubrique('documents', adresse, lieu)) return '/ferme/documents';
  if (/^\/comptabilite\/(fiscalite-impots|fiscalite-rsa|fiscalite-rsa-trimestrielle|fiscalite-rsa-annuelle)$/.test(adresse)) return '/comptabilite/fiscalite';
  if (adresse === '/comptabilite/tresorerie-reglages') return '/comptabilite/tresorerie';
  // La saisie d'une écriture revient à la liste des écritures.
  if (adresse === '/comptabilite/nouvelle') return '/comptabilite/liste';
  if (/^\/comptabilite\/(facture|vente)\/[^/]+$/.test(adresse)) return '/comptabilite/liste';
  // La fiche d'une recette revient à la bibliothèque des recettes, pas à la racine de l'Atelier.
  if (adresse === '/ferme/atelier/recette') return ROUTES.PRODUCTION_RECETTES;
  // La fabrication d'un produit revient à la page « Fabriquer » (la liste des produits), pas à la racine de l'Atelier.
  if (adresse === '/ferme/atelier/fabrication-simple') return ROUTES.terrain('fabriquer');
  // Un lieu, sa page (`/ferme/atelier/lieu/<cle>`) ou une fiche ouverte depuis lui (`…/<cle>/<type>/<id>`) : la fiche revient à sa page ;
  // la page revient à l'accueil (les aliments, les animaux à la Ferme) ou à l'Atelier.
  const deLieu = PAGE_OU_FICHE_DE_LIEU.exec(adresse);
  if (deLieu) {
    const [, base, cle, fiche] = deLieu;
    if (fiche) return `${base}/${cle}`;
    if (LIEUX_DE_L_ACCUEIL.includes(cle)) return '/';
    if (LIEUX_DU_CHEPTEL.includes(cle)) return ROUTES.FERME;
    return base === '/accueil/lieu' ? '/' : '/ferme/atelier';
  }
  // Les anciennes adresses des lieux (« ?lieu= ») : la page d'un lieu ouverte depuis l'accueil revient à l'accueil (les animaux à la Ferme).
  if (adresse === '/accueil/lieu') return lieu === 'animaux' ? ROUTES.FERME : '/';
  if (adresse === '/ferme/atelier/lieu') {
    if (lieu && LIEUX_DE_L_ACCUEIL.includes(lieu)) return '/';
    if (lieu && LIEUX_DU_CHEPTEL.includes(lieu)) return '/ferme';
    return '/ferme/atelier';
  }
  // Les pages de la Ferme (atelier, commerce, gestion, documents) : l'atelier revient à sa racine, une nouvelle vente à son produit, une vente à la liste des ventes, le reste à la Ferme.
  if (adresse.startsWith('/ferme/atelier/')) return adresse === '/ferme/atelier/terrain' ? '/ferme' : ROUTES.terrain('atelier');
  const nouvelleVente = /^\/ferme\/documents\/vente\/([^/]+)\/nouvelle$/.exec(adresse);
  if (nouvelleVente) return `${ROUTES.PRODUCTION_VENTES_SIMPLE}/${nouvelleVente[1]}`;
  if (adresse.startsWith(`${ROUTES.PRODUCTION_VENTES_SIMPLE}/`)) return ROUTES.PRODUCTION_VENTES_SIMPLE;
  if (adresse.startsWith('/ferme/')) return '/ferme';
  // La Comptabilité est un onglet : ses pages reviennent à elle, et les fiches de contact à la liste des contacts.
  if (adresse.startsWith('/comptabilite/contacts/')) return '/comptabilite/contacts';
  // Les pages de l'agritourisme (sous Plus) reviennent à Plus.
  if (COMMERCIAL_DES_VISITES.includes(adresse) || adresse.startsWith('/plus/visite')) return '/plus';
  const premier = adresse.split('/')[1] ?? '';
  switch (premier) {
    case 'comptabilite':
      return '/comptabilite';
    case 'cheptel':
    case 'sante':
      return '/cheptel';
    case 'commercial':
      return '/plus';
    default:
      // Argent, réglages, organisation, didacticiel, clients : ce sont les rubriques du menu Plus.
      return '/plus';
  }
}
