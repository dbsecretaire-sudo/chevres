import type { Vente } from '@/features/comptabilite/types';
import { ID_FACTURE_VENTE } from '@/shared/constants/comptabilite';
import { ROUTES } from '@/shared/constants/routes';

/**
 * La clé qui regroupe les ventes d'une même facture : leur document de regroupement (un identifiant automatique, invisible), sinon leur
 * numéro de facture. Rien pour une vente seule, sans facture.
 */
export const cleFactureDeVente = (v: Pick<Vente, 'groupe' | 'numeroFacture'>): string | undefined =>
  v.groupe ?? (v.numeroFacture?.trim() || undefined);

/** Vrai pour l'identifiant d'une facture de vente regroupée (plusieurs produits sous un même numéro de facture). */
export const estFactureDeVente = (id: string): boolean => id.startsWith(ID_FACTURE_VENTE);

/** Le numéro de facture d'un identifiant de facture de vente regroupée. */
export const numeroDeFactureDeVente = (id: string): string => id.slice(ID_FACTURE_VENTE.length);

/** L'adresse d'une écriture de vente : sa facture (si ses produits sont regroupés) ou sa fiche de vente. */
export const adresseDeLaVente = (id: string): string =>
  estFactureDeVente(id) ? ROUTES.factureDeVente(numeroDeFactureDeVente(id)) : ROUTES.ficheVente(id);
