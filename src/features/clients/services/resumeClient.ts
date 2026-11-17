import type { Facture, TypeFromage, UniteVente, Vente } from '@/features/comptabilite/types';
import { cleFactureDeVente } from '@/features/comptabilite/utils/facturesDeVente';
import {
  CATEGORIE_DEPENSE,
  CATEGORIES_VENTE_VIANDE,
  CATEGORIE_RECETTE,
  CATEGORIE_VENTE,
  ID_FACTURE_VENTE,
  SOURCE_TRANSACTION,
  TYPE_FACTURE,
  TYPE_FROMAGE,
  UNITE_VENTE,
} from '@/shared/constants/comptabilite';
import type { ValeurDe } from '@/shared/constants/valeurDe';
import { TEXTES } from '@/shared/textes';
import { LABEL_TYPE_FROMAGE, LABEL_UNITE_VENTE_COURT } from '@/shared/textes/libelles';
import { libelleCategorieVente } from '@/features/comptabilite/utils/ventes';

/** Une vente ou une facture émise rattachée à un client, prête à être listée. */
export interface EcritureClient {
  id: string;
  date: string;
  titre: string;
  /** Négatif pour une somme rendue au client (un remboursement). */
  montant: number;
  source: ValeurDe<typeof SOURCE_TRANSACTION>;
}

export const libelleUnite = (unite: string) => LABEL_UNITE_VENTE_COURT[unite as UniteVente] ?? unite;

/** Les ventes et factures émises d'un client (rattachées par son nom affiché), de la plus récente à la plus ancienne. */
export function ecrituresDuClient(ventes: Vente[], factures: Facture[]): EcritureClient[] {
  // Les ventes d'une même facture (même numéro) ne forment qu'une écriture : son total, ouverte comme la facture.
  const parFacture = new Map<string, Vente[]>();
  for (const v of ventes) {
    const cle = cleFactureDeVente(v);
    if (cle) parFacture.set(cle, [...(parFacture.get(cle) ?? []), v]);
  }
  const deFacturesDeVente: EcritureClient[] = [...parFacture].map(([, groupe]) => {
    const numero = groupe[0].numeroFacture?.trim();
    const libelle = numero ? `${TEXTES.comptabilite.factureDeVente.numero} ${numero}` : TEXTES.comptabilite.factureDeVente.sansNumero;
    return {
      id: `${ID_FACTURE_VENTE}${cleFactureDeVente(groupe[0])}`,
      date: groupe[0].date,
      titre: groupe.length > 1 ? `${libelle} · ${TEXTES.comptabilite.factureDeVente.produits(groupe.length)}` : `${libelle} · ${libelleCategorieVente(groupe[0])}`,
      montant: groupe.reduce((t, v) => t + (v.prix ?? 0), 0),
      source: SOURCE_TRANSACTION.VENTE,
    };
  });
  const deVentes: EcritureClient[] = ventes.filter((v) => !cleFactureDeVente(v)).map((v) => ({
    id: v.id,
    date: v.date,
    titre: (CATEGORIES_VENTE_VIANDE as readonly string[]).includes(v.categorie)
      ? libelleCategorieVente(v)
      : v.categorie === CATEGORIE_VENTE.OEUFS
        ? `${libelleCategorieVente(v)} — ${v.quantite}`
        : `${libelleCategorieVente(v)} — ${v.quantite} ${
            v.categorie === CATEGORIE_VENTE.LAIT ? LABEL_UNITE_VENTE_COURT[UNITE_VENTE.LITRES] : v.unite
          }`,
    montant: v.prix ?? 0,
    source: SOURCE_TRANSACTION.VENTE,
  }));
  const deFactures: EcritureClient[] = factures.map((f) => ({
    id: f.id,
    date: f.date,
    titre: f.description || TEXTES.commun.general.facture,
    // Un remboursement est une dépense : il diminue ce que le client a payé.
    montant: f.type === TYPE_FACTURE.RECUE ? -f.montant : f.montant,
    source: SOURCE_TRANSACTION.FACTURE,
  }));
  return [...deVentes, ...deFacturesDeVente, ...deFactures].sort((a, b) => b.date.localeCompare(a.date));
}

/** Sélectionne, parmi toutes les ventes et factures, celles de ce client (avec les remboursements qu'on lui a faits). */
export function filtrerParClient(nomAffiche: string, ventes: Vente[], factures: Facture[]) {
  return {
    ventes: ventes.filter((v) => v.client === nomAffiche),
    factures: factures.filter(
      (f) =>
        f.tiers === nomAffiche &&
        (f.type === TYPE_FACTURE.EMISE || f.categorieDepense === CATEGORIE_DEPENSE.REMBOURSEMENT_CLIENT),
    ),
  };
}

export interface DetailFromage {
  type: TypeFromage;
  libelle: string;
  quantite: number;
  unite: string;
}

export interface ResumeClient {
  aLait: boolean;
  totalLitresLait: number;
  aFromage: boolean;
  totalFromage: number;
  uniteFromage: string;
  /** Faux si les ventes de fromage mélangent plusieurs unités (le total n'a alors pas d'unité commune). */
  uniteFromageUniforme: boolean;
  detailFromage: DetailFromage[];
  aCabris: boolean;
  nombreCabris: number;
  kgCabris: number;
  /** Autres ventes (animaux sur pied ou vivants, viande, charcuterie) — hors cabris. */
  aAutresVentes: boolean;
  montantAutresVentes: number;
  aAide: boolean;
  montantAide: number;
  aAutre: boolean;
  montantAutre: number;
  totalPaye: number;
}

const somme = <T>(liste: T[], valeur: (element: T) => number) =>
  liste.reduce((total, e) => total + valeur(e), 0);

/** Totaux par catégorie (lait, fromage et son détail par type, cabris, aides, autres) et total payé par le client. */
export function calculerResumeClient(
  ventes: Vente[],
  factures: Facture[],
  ecritures: EcritureClient[],
): ResumeClient {
  const ventesLait = ventes.filter((v) => v.categorie === CATEGORIE_VENTE.LAIT);
  const ventesFromage = ventes.filter((v) => v.categorie === CATEGORIE_VENTE.FROMAGE);
  const ventesCabris = ventes.filter((v) => v.categorie === CATEGORIE_VENTE.CABRIS);
  const ventesAutres = ventes.filter(
    (v) =>
      ![CATEGORIE_VENTE.LAIT, CATEGORIE_VENTE.FROMAGE, CATEGORIE_VENTE.CABRIS].some((c) => c === v.categorie),
  );
  const facturesAide = factures.filter((f) => f.categorieRecette === CATEGORIE_RECETTE.AIDE);
  const facturesAutre = factures.filter((f) => f.categorieRecette === CATEGORIE_RECETTE.AUTRE);

  const uniteFromage = ventesFromage.length > 0 ? ventesFromage[0].unite : UNITE_VENTE.PIECE;

  const detailFromage = (Object.keys(LABEL_TYPE_FROMAGE) as TypeFromage[])
    .map((type) => {
      const lignes = ventesFromage.filter((v) => (v.typeFromage ?? TYPE_FROMAGE.AUTRE) === type);
      const libelleLibre = type === TYPE_FROMAGE.AUTRE ? lignes.find((v) => v.typeFromageLibre) : undefined;
      return {
        type,
        libelle: libelleLibre?.typeFromageLibre ?? LABEL_TYPE_FROMAGE[type],
        quantite: somme(lignes, (v) => v.quantite),
        unite: lignes.length > 0 ? lignes[0].unite : uniteFromage,
      };
    })
    .filter((d) => d.quantite > 0);

  return {
    aLait: ventesLait.length > 0,
    totalLitresLait: somme(ventesLait, (v) => v.quantite),
    aFromage: ventesFromage.length > 0,
    totalFromage: somme(ventesFromage, (v) => v.quantite),
    uniteFromage,
    uniteFromageUniforme: ventesFromage.every((v) => v.unite === uniteFromage),
    detailFromage,
    aCabris: ventesCabris.length > 0,
    nombreCabris: somme(ventesCabris, (v) => v.quantite),
    kgCabris: somme(ventesCabris, (v) => v.poidsKg ?? 0),
    aAutresVentes: ventesAutres.length > 0,
    montantAutresVentes: somme(ventesAutres, (v) => v.prix ?? 0),
    aAide: facturesAide.length > 0,
    montantAide: somme(facturesAide, (f) => f.montant),
    aAutre: facturesAutre.length > 0,
    montantAutre: somme(facturesAutre, (f) => f.montant),
    totalPaye: somme(ecritures, (e) => e.montant),
  };
}
