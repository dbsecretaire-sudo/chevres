import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { usePathname } from 'expo-router';
import { ROUTES } from '@/shared/constants/routes';

/**
 * Les fiches qu'un lieu de la ferme ouvre (un contact, une facture, un contrat, un dossier…) : chacune garde l'adresse du lieu, puis son type et son
 * identifiant (`…/abattoir/contact/12`). L'adresse du lieu vient de la page où il s'affiche (la ferme, ou l'accueil pour les aliments).
 */
export interface FichesDuLieu {
  contact: (id: string) => string;
  facture: (id: string) => string;
  vente: (id: string) => string;
  contrat: (id: string) => string;
  dossier: (contact: string, dossier: string) => string;
  enlevement: (id: string) => string;
  livraison: (id: string) => string;
  association: (id: string) => string;
}

/** Les fiches d'un lieu, sous l'adresse de base donnée. */
export function fichesDuLieu(base: string, cle: string): FichesDuLieu {
  const detail = (type: string, ...ids: string[]) => ROUTES.detailDuLieu(base, cle, type, ...ids);
  return {
    contact: (id) => detail('contact', id),
    facture: (id) => detail('facture', id),
    vente: (id) => detail('vente', id),
    contrat: (id) => detail('contrat', id),
    dossier: (contact, dossier) => detail('dossier', contact, dossier),
    enlevement: (id) => detail('enlevement', id),
    livraison: (id) => detail('livraison', id),
    association: (id) => detail('association', id),
  };
}

const ContexteDuLieu = createContext<FichesDuLieu | null>(null);

/** Donne à la page d'un lieu (et à ses tableaux) les adresses de ses fiches. `cle` est l'identifiant du lieu (« abattoir »). */
export function FichesDuLieuProvider({ cle, children }: { cle: string; children: ReactNode }) {
  const adresse = usePathname();
  const fiches = useMemo(() => fichesDuLieu(ROUTES.baseDuLieu(adresse), cle), [adresse, cle]);
  return <ContexteDuLieu.Provider value={fiches}>{children}</ContexteDuLieu.Provider>;
}

/** Les adresses des fiches du lieu où l'on se trouve. À appeler dans une page ou un tableau affiché par FichesDuLieuProvider. */
export function useFichesDuLieu(): FichesDuLieu {
  const fiches = useContext(ContexteDuLieu);
  if (!fiches) throw new Error('useFichesDuLieu : le composant n’est pas affiché dans un lieu.');
  return fiches;
}
