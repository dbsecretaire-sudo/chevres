import { ROUTES } from '@/shared/constants/routes';

/**
 * Les deux volets de la ferme qui se parcourent par le titre à onglets : la Ferme et les Documents. L'Atelier et le Commerce sont passés
 * dans la page Plus (à la suite de l'agritourisme). L'en-tête les affiche à la place du titre sur ces deux pages.
 */
export const ONGLETS_FERME: readonly { libelle: string; adresse: string }[] = [
  { libelle: 'Ferme', adresse: ROUTES.CHEPTEL },
  { libelle: 'Documents', adresse: ROUTES.FERME_DOCUMENTS },
];

/** L'onglet correspondant à une adresse : la Ferme ouverte depuis l'accueil (son adresse /accueil/ferme) reste l'onglet Ferme. */
export const ongletDeLAdresse = (adresse: string) =>
  ONGLETS_FERME.find((o) => o.adresse === adresse || (adresse === ROUTES.ACCUEIL_FERME && o.adresse === ROUTES.CHEPTEL));
