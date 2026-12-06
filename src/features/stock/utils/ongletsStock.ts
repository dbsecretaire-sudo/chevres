import { TYPE_ANIMAL_ETABLISSEMENT } from '@/shared/constants/etablissements';
import { GENRE_ARTICLE } from '@/shared/constants/stock';
import type { GenreArticle } from '@/features/stock/types';

/** L'onglet des œufs : ils n'ont pas d'article, seulement un prix (celui de l'inventaire). */
export const ONGLET_OEUFS = 'oeufs';

export type Onglet = typeof ONGLET_OEUFS | GenreArticle;

/**
 * Les catégories du stock sur le téléphone. `ajout` est le bouton d'ajout de la catégorie (absent quand on ne l'ajoute pas à la main : les boucles
 * entrent par un achat, les œufs n'ont pas d'article). `unite` est celle de la quantité (le kilo des aliments).
 */
export const ONGLETS: { cle: Onglet; titre: string; ajout?: string; unite?: string }[] = [
  { cle: GENRE_ARTICLE.FROMAGE, titre: 'Fromages', ajout: 'Ajouter un fromage' },
  { cle: ONGLET_OEUFS, titre: 'Œufs' },
  { cle: GENRE_ARTICLE.VIANDE, titre: 'Viande', ajout: 'Ajouter une viande' },
  { cle: GENRE_ARTICLE.PLAT, titre: 'Plats', ajout: 'Ajouter un plat' },
  { cle: GENRE_ARTICLE.SAVON, titre: 'Savons', ajout: 'Ajouter un savon' },
  { cle: GENRE_ARTICLE.EMBALLAGE, titre: 'Emballages', ajout: 'Ajouter un emballage' },
  { cle: GENRE_ARTICLE.ALIMENT, titre: 'Aliments', ajout: 'Ajouter un aliment', unite: 'kg' },
  { cle: GENRE_ARTICLE.BOUCLE, titre: 'Boucles' },
  { cle: GENRE_ARTICLE.ENTRETIEN, titre: 'Entretien', ajout: 'Ajouter un produit d’entretien' },
  { cle: GENRE_ARTICLE.MATERIEL, titre: 'Matériel', ajout: 'Ajouter un matériel' },
  { cle: GENRE_ARTICLE.BATIMENT, titre: 'Bâtiment', ajout: 'Ajouter un matériel de bâtiment' },
  { cle: GENRE_ARTICLE.EQUIPEMENT, titre: 'Consommables', ajout: 'Ajouter un consommable' },
];

/** Le titre de la sous-section des activités annexes, sous les catégories. */
export const TITRE_ACTIVITE_ANNEXE = 'Activité annexe';

/** Les catégories de l'espèce active : les œufs sont ceux des poules, le savon est celui de la chèvre ; les plats et la viande valent pour toutes. */
export const ongletVisible = (cle: Onglet, espece: string): boolean => {
  if (cle === ONGLET_OEUFS) return espece === TYPE_ANIMAL_ETABLISSEMENT.POULES;
  if (cle === GENRE_ARTICLE.SAVON) return espece === TYPE_ANIMAL_ETABLISSEMENT.CHEVRES;
  return true;
};
