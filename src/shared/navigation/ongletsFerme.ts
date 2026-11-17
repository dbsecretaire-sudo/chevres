import { ROUTES } from '@/shared/constants/routes';

/**
 * Les quatre pages de la ferme qui se parcourent par le titre à onglets : la Ferme, l'Atelier, le Commerce et les Documents. Le titre de la page
 * courante est une de ces pages ; les autres s'ouvrent d'un appui. L'en-tête les affiche à la place du titre sur ces quatre pages.
 */
export const ONGLETS_FERME: readonly { libelle: string; adresse: string }[] = [
  { libelle: 'Ferme', adresse: ROUTES.CHEPTEL },
  { libelle: 'Atelier', adresse: ROUTES.PRODUCTION },
  { libelle: 'Commerce', adresse: ROUTES.FERME_COMMERCE },
  { libelle: 'Documents', adresse: ROUTES.FERME_DOCUMENTS },
];

/** L'onglet correspondant à une adresse : la Ferme ouverte depuis l'accueil (son adresse /accueil/ferme) reste l'onglet Ferme. */
export const ongletDeLAdresse = (adresse: string) =>
  ONGLETS_FERME.find((o) => o.adresse === adresse || (adresse === ROUTES.ACCUEIL_FERME && o.adresse === ROUTES.CHEPTEL));
