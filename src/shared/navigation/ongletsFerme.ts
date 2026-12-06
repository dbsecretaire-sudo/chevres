import { ROUTES } from '@/shared/constants/routes';

/**
 * Les deux volets de la ferme qui se parcourent par le titre à onglets : la Ferme et les Documents. L'Atelier et le Commerce sont passés
 * dans la page Plus (à la suite de l'agritourisme). L'en-tête les affiche à la place du titre sur ces deux pages.
 */
/** L'adresse de la Ferme : l'onglet du bas (/cheptel). */
const ADRESSE_FERME = '/cheptel';

/** Les autres adresses qui affichent la Ferme : la route /ferme, et l'accueil ouvert depuis l'accueil (/accueil/ferme). */
const ADRESSES_FERME_AUTRES: readonly string[] = [ROUTES.CHEPTEL, ROUTES.ACCUEIL_FERME];

export const ONGLETS_FERME: readonly { libelle: string; adresse: string }[] = [
  { libelle: 'Ferme', adresse: ADRESSE_FERME },
  { libelle: 'Documents', adresse: ROUTES.FERME_DOCUMENTS },
];

/** L'onglet correspondant à une adresse : la Ferme, quelle que soit son adresse (/cheptel, /ferme ou /accueil/ferme). */
export const ongletDeLAdresse = (adresse: string) =>
  ONGLETS_FERME.find(
    (o) => o.adresse === adresse || (o.adresse === ADRESSE_FERME && ADRESSES_FERME_AUTRES.includes(adresse)),
  );
