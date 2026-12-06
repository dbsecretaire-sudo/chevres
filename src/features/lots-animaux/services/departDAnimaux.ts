import type { DocumentCirculationDepose } from '@/features/comptabilite/types';
import type { LotAnimaux } from '@/features/settings/settings';
import { numerosDeBoucles } from '@/features/cheptel/utils/numerosBoucles';
import { CATEGORIE_LOT } from '@/shared/constants/lots';
import { formatDateFR } from '@/shared/utils/dates';
import { generateId } from '@/shared/utils/id';
import { TEXTES } from '@/shared/textes';

interface Livraison {
  /** Le jour de la livraison (AAAA-MM-JJ) : la date de la sortie du cheptel, celle de l'abattage. */
  date: string;
  /** Les boucles des animaux livrés (celles qu'ils n'ont pas ne peuvent pas figurer dans un bon). */
  boucles: readonly string[];
  /** Le document de circulation, déposé avant toute écriture ; absent tant qu'il manque. */
  document?: DocumentCirculationDepose;
  /** L'abattoir (l'identifiant de sa fiche) où partent les animaux : deux abattoirs le même jour font deux bons. */
  contactCle?: string;
  nouvelId?: () => string;
}

const reunir = (a: string, b: readonly string[]): string =>
  [...new Set([...numerosDeBoucles(a), ...b.map((x) => x.trim()).filter(Boolean)])].sort().join(', ');

/**
 * Le bon de livraison d'une livraison à l'abattoir, ajouté aux lots (ou complété quand le bon du même jour pour le même abattoir existe déjà : deux livraisons le même jour
 * ne font qu'un bon et qu'un document). Rend les lots et le bon. La vente d'animaux vivants a ses propres enregistrements (voir ventesVivants.ts).
 */
export function lotDuBonDeLivraison(lots: readonly LotAnimaux[], d: Livraison): { lots: LotAnimaux[]; lot: LotAnimaux } {
  const index = lots.findIndex((l) => l.abattoir === d.date && l.contactCle === d.contactCle);
  if (index >= 0) {
    const lot: LotAnimaux = {
      ...lots[index],
      boucles: reunir(lots[index].boucles, d.boucles),
      depart: true,
      documentCirculation: d.document ?? lots[index].documentCirculation,
    };
    return { lots: lots.map((l, i) => (i === index ? lot : l)), lot };
  }
  const lot: LotAnimaux = {
    id: (d.nouvelId ?? generateId)(),
    nom: TEXTES.cheptel.lots.abattoirDu(formatDateFR(d.date)),
    boucles: reunir('', d.boucles),
    categorie: CATEGORIE_LOT.ABATTOIR,
    depart: true,
    abattoir: d.date,
    contactCle: d.contactCle,
    documentCirculation: d.document,
  };
  return { lots: [...lots, lot], lot };
}

/** Les lots d'abattoir qui attendent leur facture (celle de l'abattoir, émise quelques jours après le départ) : ceux sans facture liée. */
export const lotsDAbattoirAFacturer = (lots: readonly LotAnimaux[]): LotAnimaux[] =>
  lots.filter((l) => !!l.abattoir && !l.factureId).sort((a, b) => (b.abattoir ?? '').localeCompare(a.abattoir ?? ''));

/** Lie la facture de l'abattoir à son lot (sans rien changer d'autre : la date des animaux reste celle du départ). */
export const lierLaFactureAuLot = (lots: readonly LotAnimaux[], lotId: string, factureId: string): LotAnimaux[] =>
  lots.map((l) => (l.id === lotId ? { ...l, factureId, fraisAbattoir: undefined } : l));

/** Note le poids (kg) de toute la viande du lot du jour d'abattage `jour`, d'après la facture de vente (le lot de ce jour, sinon rien). */
export const poserLePoidsDuLot = (lots: readonly LotAnimaux[], jour: string, poidsKg: number): LotAnimaux[] => {
  const index = lots.findIndex((l) => l.abattoir === jour);
  return index < 0 ? [...lots] : lots.map((l, i) => (i === index ? { ...l, poidsKg } : l));
};

/** Détache la facture supprimée de son lot : un bon de livraison garde ses animaux et son document ; il attend sa facture. */
export const delierLaFactureDuLot = (lots: readonly LotAnimaux[], factureId: string): LotAnimaux[] =>
  lots.map((l) => (l.factureId === factureId ? { ...l, factureId: undefined } : l));

/** Pose (ou retire, avec `undefined`) le document de circulation d'un lot. */
export const poserLeDocumentDuLot = (
  lots: readonly LotAnimaux[],
  lotId: string,
  document: DocumentCirculationDepose | undefined,
): LotAnimaux[] => lots.map((l) => (l.id === lotId ? { ...l, documentCirculation: document } : l));
