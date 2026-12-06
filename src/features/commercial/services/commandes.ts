import type { Commande, LigneCommande } from '@/features/commercial/types';
import { enregistrerCommande } from '@/features/commercial/repository';
import { enregistrerVente, supprimerVente } from '@/features/comptabilite/repository/ventes';
import type { ActiviteComptable, Vente } from '@/features/comptabilite/types';
import {
  CATEGORIE_VENTE,
  SEPARATEUR_ANIMAUX,
  TYPE_CHOIX_FACTURE,
  TYPE_FROMAGE,
  UNITE_VENTE,
} from '@/shared/constants/comptabilite';
import { STATUT_COMMANDE, STATUTS_COMMANDE_OUVERTE } from '@/shared/constants/commercial';
import { GENRE_ARTICLE, ROLE_VIANDE } from '@/shared/constants/stock';
import { tauxTvaDeLaVente } from '@/shared/dictionnaire/tauxParProduit';
import { roleDeLaViande } from '@/features/stock/services/stock';
import { todayISO } from '@/shared/utils/dates';

const arrondi = (valeur: number): number => Math.round(valeur * 100) / 100;

/**
 * Le prix à la pièce d'un fromage pour une catégorie de client : celui du tarif de cette catégorie, à défaut le prix de l'inventaire.
 * Rien quand ni l'un ni l'autre n'est défini.
 */
export function prixDuTarif(
  article: string,
  categorieClient: string | undefined,
  tarifs: Record<string, Record<string, number>>,
  prixInventaire: Record<string, number>,
): number | undefined {
  return (categorieClient ? tarifs[article]?.[categorieClient] : undefined) ?? prixInventaire[article];
}

/** Le montant d'une ligne de commande. */
export const totalLigne = (ligne: Pick<LigneCommande, 'quantite' | 'prixUnitaire'>): number =>
  arrondi(ligne.quantite * ligne.prixUnitaire);

/** Le montant d'une commande : la somme de ses lignes. */
export const totalCommande = (commande: Pick<Commande, 'lignes'>): number =>
  arrondi(commande.lignes.reduce((t, l) => t + totalLigne(l), 0));

/** Ce qu'une commande peut facturer d'un coup : une ligne (fromage, viande, charcuterie), ou les animaux réservés pour le contact. */
export type ElementACommande =
  | { type: 'ligne'; ligne: LigneCommande }
  | { type: 'animaux'; ids: string[]; etat?: 'vivants' | 'morts' };

/** Les éléments d'une commande qui restent à facturer : ses lignes pas encore facturées, et ses animaux réservés (pas encore vendus). */
export function elementsAFacturer(
  commande: Commande,
  idsAnimauxReserves: string[],
  /** Les animaux réservés sont remis vivants ou morts (quand leurs réservations le disent toutes). */
  etat?: 'vivants' | 'morts',
): ElementACommande[] {
  const faites = new Set(commande.lignesFacturees ?? []);
  // Les animaux d'une ligne (désignés par leur boucle) font partie de cette ligne : ils ne forment pas un élément à part.
  const dansLesLignes = new Set(commande.lignes.flatMap((l) => l.animalIds ?? []));
  const reservesHorsLignes = idsAnimauxReserves.filter((id) => !dansLesLignes.has(id));
  return [
    ...commande.lignes
      .filter((l) => l.quantite > 0 && !faites.has(l.id))
      .map((ligne): ElementACommande => ({ type: 'ligne', ligne })),
    ...(reservesHorsLignes.length > 0 ? [{ type: 'animaux', ids: reservesHorsLignes, etat } as ElementACommande] : []),
  ];
}

/**
 * Le total d'un bon de commande : ce que ses ventes ont facturé (lignes et animaux), plus ses lignes pas encore facturées. Sans vente, c'est
 * le total de ses lignes. Les animaux d'un bon n'ont pas de ligne : leur prix vient de la vente qui les a facturés.
 */
export function totalDuBon(commande: Commande, prixDesVentes: Map<string, number>): number {
  const facturees = new Set(commande.lignesFacturees ?? []);
  const factureEnVente = (commande.venteIds ?? []).reduce((t, id) => t + (prixDesVentes.get(id) ?? 0), 0);
  const resteAFacturer = totalCommande({ lignes: commande.lignes.filter((l) => !facturees.has(l.id)) });
  return arrondi(factureEnVente + resteAFacturer);
}

/** Vrai tant que la commande reste à préparer ou à livrer. */
export const commandeOuverte = (commande: Pick<Commande, 'statut'>): boolean =>
  STATUTS_COMMANDE_OUVERTE.includes(commande.statut);

/** Les pièces à préparer pour un ensemble de commandes : chaque fromage avec la quantité totale à sortir. */
export function totalAPreparer(
  commandes: Commande[],
): { article: string; libelle: string; quantite: number; nombre?: number }[] {
  const parArticle = new Map<string, { article: string; libelle: string; quantite: number; nombre?: number }>();
  for (const c of commandes.filter(commandeOuverte)) {
    for (const l of c.lignes) {
      const ligne = parArticle.get(l.article) ?? { article: l.article, libelle: l.libelle, quantite: 0 };
      ligne.quantite += l.quantite;
      // Le nombre de pièces (informatif) : la somme des nombres saisis, s'il y en a.
      if (l.nombre !== undefined) ligne.nombre = (ligne.nombre ?? 0) + l.nombre;
      parArticle.set(l.article, ligne);
    }
  }
  return [...parArticle.values()].sort((a, b) => a.libelle.localeCompare(b.libelle));
}

/** Vrai pour une ligne de viande, de charcuterie, de plat préparé ou de savon (une ligne de l'inventaire « viande », « plat » ou « savon »), sinon c'est un fromage. */
export const estLigneDeViande = (article: string): boolean =>
  article.startsWith(`${GENRE_ARTICLE.VIANDE}:`) ||
  article.startsWith(`${GENRE_ARTICLE.PLAT}:`) ||
  article.startsWith(`${GENRE_ARTICLE.SAVON}:`);

/** La vente que la livraison d'une ligne de commande enregistre : des fromages, de la viande ou de la charcuterie à la pièce, au prix de la commande. */
export function venteDeLaLigne(
  commande: Commande,
  ligne: LigneCommande,
  dateLivraison: string,
  activite: ActiviteComptable,
  avecFacture: boolean,
  numeroFacture?: string,
): Omit<Vente, 'id'> {
  if (estLigneDeViande(ligne.article)) {
    // Un savon se vend dans sa propre catégorie (cosmétique, TVA à 20 %) ; le reste, comme de la charcuterie.
    const categorie = ligne.article.startsWith(`${GENRE_ARTICLE.SAVON}:`)
      ? CATEGORIE_VENTE.SAVONS
      : CATEGORIE_VENTE.BOUCHERIE_CHARCUTERIE;
    return {
      activite,
      date: dateLivraison,
      categorie,
      // Le détail de la vente est la ligne de l'inventaire : c'est elle qui baisse au stock.
      precision: ligne.libelle,
      quantite: ligne.quantite,
      unite: UNITE_VENTE.PIECE,
      prix: totalLigne(ligne),
      tauxTva: tauxTvaDeLaVente(categorie),
      client: commande.client,
      choixFacture: avecFacture ? TYPE_CHOIX_FACTURE.AVEC_FACTURE : TYPE_CHOIX_FACTURE.SANS_FACTURE,
      numeroFacture: avecFacture ? numeroFacture?.trim() || undefined : undefined,
      payee: commande.enAttente ? false : undefined,
      echeance: commande.enAttente && commande.echeance ? commande.echeance : undefined,
      circuit: commande.circuit,
      commandeId: commande.id,
      fromages: ligne.lotIds?.length ? ligne.lotIds.join(SEPARATEUR_ANIMAUX) : undefined,
    };
  }
  const code = ligne.article.split(':')[1];
  const type = (Object.values(TYPE_FROMAGE) as string[]).includes(code)
    ? (code as (typeof TYPE_FROMAGE)[keyof typeof TYPE_FROMAGE])
    : TYPE_FROMAGE.AUTRE;
  return {
    activite,
    date: dateLivraison,
    categorie: CATEGORIE_VENTE.FROMAGE,
    typeFromage: type,
    typeFromageLibre: type === TYPE_FROMAGE.AUTRE ? ligne.libelle : undefined,
    quantite: ligne.quantite,
    unite: UNITE_VENTE.PIECE,
    prix: totalLigne(ligne),
    tauxTva: tauxTvaDeLaVente(CATEGORIE_VENTE.FROMAGE),
    client: commande.client,
    choixFacture: avecFacture ? TYPE_CHOIX_FACTURE.AVEC_FACTURE : TYPE_CHOIX_FACTURE.SANS_FACTURE,
    numeroFacture: avecFacture ? numeroFacture?.trim() || undefined : undefined,
    payee: commande.enAttente ? false : undefined,
    echeance: commande.enAttente && commande.echeance ? commande.echeance : undefined,
    circuit: commande.circuit,
    commandeId: commande.id,
    fromages: ligne.lotIds?.length ? ligne.lotIds.join(SEPARATEUR_ANIMAUX) : undefined,
  };
}

/**
 * Livre une commande : chaque ligne devient une vente de fromages (le stock et la comptabilité suivent), la commande passe à
 * « livrée » et garde ses ventes pour pouvoir être défaite.
 */
export async function livrerCommande(
  commande: Commande,
  dateLivraison: string,
  activite: ActiviteComptable,
  avecFacture: boolean,
  numeroFacture?: string,
): Promise<Commande> {
  const venteIds: string[] = [...(commande.venteIds ?? [])];
  const faites = new Set(commande.lignesFacturees ?? []);
  // Les lignes déjà facturées (par parties) ne sont pas refaites.
  for (const ligne of commande.lignes.filter((l) => l.quantite > 0 && !faites.has(l.id))) {
    const vente = await enregistrerVente(
      venteDeLaLigne(commande, ligne, dateLivraison, activite, avecFacture, numeroFacture),
    );
    venteIds.push(vente.id);
  }
  return enregistrerCommande({
    ...commande,
    statut: STATUT_COMMANDE.LIVREE,
    dateLivraison,
    venteIds,
    lignesFacturees: commande.lignes.map((l) => l.id),
  });
}

/** Défait une livraison : ses ventes sont supprimées (le stock revient) et la commande redevient « préparée ». */
export async function annulerLivraison(commande: Commande): Promise<Commande> {
  for (const id of commande.venteIds ?? []) await supprimerVente(id);
  return enregistrerCommande({
    ...commande,
    statut: STATUT_COMMANDE.PREPAREE,
    dateLivraison: undefined,
    venteIds: undefined,
    lignesFacturees: undefined,
  });
}

/** Une ligne au kilo (cabri, animal mort, animal vivant) : sa quantité est un poids, et ses animaux (boucles) partent avec la vente. */
export const estLigneAuKilo = (article: string): boolean => roleDeLaViande(article) !== undefined;

/** Ce qui manque pour marquer une commande payée : le poids, puis les animaux, de chaque ligne au kilo. Rien quand tout est là. */
export function manquePourPayer(commande: Commande): string | undefined {
  const ligne = commande.lignes.find(
    (l) => estLigneAuKilo(l.article) && (!(l.quantite > 0) || (l.animalIds ?? []).length === 0),
  );
  if (!ligne) return undefined;
  if (!(ligne.quantite > 0)) return `Il manque le poids de « ${ligne.libelle} ».`;
  return `Il manque les animaux de « ${ligne.libelle} ». Choisissez-les avec « Modifier les animaux ».`;
}

/**
 * La vente d'une ligne au kilo : les animaux choisis sortent du cheptel, et le prix est le poids × le prix au kilo de la ligne. Un cabri ou un
 * animal mort se vend mort ; un animal vivant, vivant. Sans facture (le choix se fait en mode avancé).
 */
function venteDAnimauxDeLaLigne(commande: Commande, ligne: LigneCommande, date: string, activite: ActiviteComptable): Omit<Vente, 'id'> {
  const role = roleDeLaViande(ligne.article);
  const ids = ligne.animalIds ?? [];
  return {
    activite,
    date,
    categorie: CATEGORIE_VENTE.VIANDE,
    precision: ligne.libelle,
    quantite: ids.length,
    unite: UNITE_VENTE.PIECE,
    poidsKg: ligne.quantite,
    prix: totalLigne(ligne),
    tauxTva: tauxTvaDeLaVente(CATEGORIE_VENTE.VIANDE),
    client: commande.client,
    choixFacture: TYPE_CHOIX_FACTURE.SANS_FACTURE,
    jeune: role === ROLE_VIANDE.JEUNE ? true : undefined,
    etatAnimaux: role === ROLE_VIANDE.VIVANT ? 'vivants' : 'morts',
    animaux: ids.join(SEPARATEUR_ANIMAUX),
    circuit: commande.circuit,
    commandeId: commande.id,
  };
}

/**
 * Marque une commande payée : chaque ligne devient une vente (les animaux au kilo avec leurs animaux, les fromages et la charcuterie à la pièce).
 * La vente est datée de la livraison prévue, sinon d'aujourd'hui. Ses identifiants sont gardés sur la commande, pour la défaire.
 * Ses lignes sont marquées facturées : « Livrer » en mode avancé ne les vend pas une seconde fois.
 */
export async function encaisserCommande(commande: Commande, activite: ActiviteComptable): Promise<Commande> {
  const date = commande.livraisonPrevue || todayISO();
  const venteIds: string[] = [];
  const lignes = commande.lignes.filter((l) => l.quantite > 0);
  for (const ligne of lignes) {
    const vente = await enregistrerVente(
      estLigneAuKilo(ligne.article)
        ? venteDAnimauxDeLaLigne(commande, ligne, date, activite)
        : venteDeLaLigne({ ...commande, enAttente: undefined }, ligne, date, activite, false),
    );
    venteIds.push(vente.id);
  }
  const facturees = new Set([...(commande.lignesFacturees ?? []), ...lignes.map((l) => l.id)]);
  return { ...commande, enAttente: undefined, venteIds, lignesFacturees: [...facturees] };
}

/**
 * Défait le paiement : les ventes de la commande sont retirées (le stock et les animaux reviennent). Une commande pas encore livrée
 * repart sans lignes facturées ; une commande livrée garde les siennes.
 */
export async function retirerVentesDeLaCommande(commande: Commande): Promise<Commande> {
  for (const id of commande.venteIds ?? []) await supprimerVente(id);
  return {
    ...commande,
    venteIds: undefined,
    lignesFacturees: commande.statut === STATUT_COMMANDE.LIVREE ? commande.lignesFacturees : undefined,
  };
}
