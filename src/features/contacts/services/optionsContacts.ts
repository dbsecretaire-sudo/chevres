import type { Client } from '@/features/clients/types';
import type { Fournisseur } from '@/features/fournisseurs/types';
import type { SelectOption } from '@/shared/components/SelectModal';
import { categorieClientDe, categoriesClient } from '@/shared/dictionnaire/categoriesClient';
import { categorieFournisseurDe, categoriesFournisseur } from '@/shared/dictionnaire/categoriesFournisseur';
import { nomComplet } from '@/shared/utils/personne';

/**
 * Le nom de la catégorie d'un client. Une catégorie absente de la liste des clients (mais présente dans celle des contacts, comme
 * « Association agricole ») garde son nom au lieu de retomber sur « Particulier ».
 */
const nomCategorieDuClient = (id: string | undefined): string => {
  if (id && !categoriesClient().some((c) => c.id === id)) {
    const dansLesContacts = categoriesFournisseur().find((c) => c.id === id);
    if (dansLesContacts) return dansLesContacts.nom;
  }
  return categorieClientDe(id).nom;
};

/** Un client dans une liste de choix : rangé sous sa catégorie (Particulier, Abattoir, Élevage…), avec `parCategories` la liste commence par elles. */
export const optionClient = (c: Client): SelectOption<string> => ({
  value: c.id,
  label: nomComplet(c),
  groupe: nomCategorieDuClient(c.categorie),
});

/** Un fournisseur dans une liste de choix : rangé sous sa catégorie (Vétérinaire, Abattoir, Élevage…). */
export const optionFournisseur = (f: Fournisseur): SelectOption<string> => ({
  value: f.id,
  label: f.nomEntreprise,
  groupe: categorieFournisseurDe(f.categorie).nom,
});
