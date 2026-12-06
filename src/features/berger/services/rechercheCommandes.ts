import { estLigneAuKilo } from '@/features/commercial/services/commandes';
import type { Commande } from '@/features/commercial/types';
import type { Chevre } from '@/features/cheptel/types';

/** Minuscules, sans accents : « Chèvre » et « chevre » se trouvent pareil. */
const normaliser = (texte: string): string =>
  texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** La date ISO (« 2027-01-10 ») en « 10/01/2027 » et « 10/01 » : c'est ainsi qu'on la tape. */
function datesRecherchables(iso: string | undefined): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return [];
  const [, annee, mois, jour] = m;
  return [iso ?? '', `${jour}/${mois}/${annee}`, `${jour}/${mois}`];
}

/** Un nombre tel qu'on le tape : « 16 » et « 16,5 » (et « 16.5 »). */
const nombresRecherchables = (nombre: number): string[] => [String(nombre), String(nombre).replace('.', ',')];

/**
 * Tout ce qui se cherche dans une commande du mode simple : le numéro, le client, la date de livraison, chaque produit, le nombre de cabris,
 * leur poids, et le numéro de boucle de la mère de chaque cabri commandé.
 */
export function elementsDeLaCommande(commande: Commande, animauxParId: Map<string, Chevre>): string[] {
  const elements: string[] = [commande.numero, commande.client, ...datesRecherchables(commande.livraisonPrevue)];
  for (const ligne of commande.lignes) {
    elements.push(ligne.libelle);
    if (estLigneAuKilo(ligne.article)) {
      elements.push(...(ligne.nombre !== undefined ? [`${ligne.nombre}`, `${ligne.nombre} cabris`] : []));
      if (ligne.quantite > 0) elements.push(...nombresRecherchables(ligne.quantite));
      for (const id of ligne.animalIds ?? []) {
        const mere = animauxParId.get(id)?.mereNumeroBoucle;
        if (mere) elements.push(mere);
      }
    } else {
      elements.push(...nombresRecherchables(ligne.quantite));
    }
  }
  return elements.filter((e) => e !== '');
}

/**
 * Vrai quand la commande correspond à la recherche : chaque mot tapé se trouve dans l'un de ses éléments (ordre et casse sans importance).
 * Une recherche vide correspond à tout.
 */
export function correspondALaRecherche(commande: Commande, requete: string, animauxParId: Map<string, Chevre>): boolean {
  const mots = normaliser(requete).trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return true;
  const texte = normaliser(elementsDeLaCommande(commande, animauxParId).join(' | '));
  return mots.every((mot) => texte.includes(mot));
}
