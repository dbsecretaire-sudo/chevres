import type { Chevre } from '@/features/cheptel/types';
import type { Facture, Vente } from '@/features/comptabilite/types';
import type { BilanAlimentation } from '@/features/exploitation/services/bilanAlimentation';
import { categorieAnimal, type CategorieAnimal } from '@/features/cheptel/utils/chevreLabel';
import { activiteVente, partsDeFacture } from '@/features/comptabilite/utils/activite';
import { especeCourante } from '@/shared/dictionnaire/animaux';
import { CATEGORIE_ANIMAL, SEXE } from '@/shared/constants/cheptel';
import { TYPE_FACTURE } from '@/shared/constants/comptabilite';
import { todayISO } from '@/shared/utils/dates';

/** L'année où commence la saison en cours (du 1er juillet au 30 juin) : 2026 pour le 2 décembre 2026, 2025 pour le 2 mars 2026. */
export function saisonEnCours(aujourdhui: string = todayISO()): number {
  const [annee, mois] = aujourdhui.split('-').map(Number);
  return mois >= 7 ? annee : annee - 1;
}

export interface StatsAccueil {
  totalVivantes: number;
  totalBoucles: number;
  chevres: number;
  boucs: number;
  cabrits: number;
  cabritsAnnee: number;
  /** Les cabris nés pendant la saison (du 1er juillet de l'année au 30 juin de l'année suivante), comptés comme ceux de l'année. */
  cabritsSaison: number;
  /** L'année où commence la saison en cours (2026 pour la saison 2026-2027). */
  saisonDebut: number;
  ventesTotal: number;
  soldeFactures: number;
  kgParAnimalAlimentation?: number;
  gParAnimalParJour: number | undefined;
}

/** Petit = moins que l’âge limite OU pas encore bouclé (même si plus âgé) ; sinon femelle/mâle adulte selon le sexe. */
export function categorieAccueil(c: Chevre): CategorieAnimal {
  if (!c.numeroBoucle || categorieAnimal(c) === CATEGORIE_ANIMAL.CABRIT) return CATEGORIE_ANIMAL.CABRIT;
  return c.sexe === SEXE.MALE ? CATEGORIE_ANIMAL.BOUC : CATEGORIE_ANIMAL.CHEVRE;
}

interface Sources {
  annee: number;
  vivantes: Chevre[];
  ventes: Vente[];
  factures: Facture[];
  alimentation: BilanAlimentation;
}

/**
 * Statistiques de l'Accueil pour l'activité (espèce) active : effectifs, alimentation et solde des
 * ventes et factures de cette activité (les écritures « commun » n'y sont pas, voir l'écran Comptabilité).
 */
export function calculerStatsAccueil({
  annee,
  vivantes,
  ventes: toutesVentes,
  factures: toutesFactures,
  alimentation,
}: Sources): StatsAccueil {
  const espece = especeCourante();
  const ventes = toutesVentes.filter((v) => activiteVente(v) === espece);
  const factures = toutesFactures
    .flatMap(partsDeFacture)
    .filter((p) => p.activite === espece)
    .map((p) => p.facture);

  const nombre = (categorie: CategorieAnimal) =>
    vivantes.filter((c) => categorieAccueil(c) === categorie).length;

  const cabritsAnnee = vivantes.filter(
    (c) => c.mereNumeroBoucle && c.dateNaissance.startsWith(String(annee)),
  ).length;
  // La saison en cours (d'après la date du jour, pas l'année choisie) : du 1er juillet N au 30 juin N+1.
  const saisonDebut = saisonEnCours();
  const debutSaison = `${saisonDebut}-07-01`;
  const finSaison = `${saisonDebut + 1}-06-30`;
  const cabritsSaison = vivantes.filter(
    (c) => c.mereNumeroBoucle && c.dateNaissance >= debutSaison && c.dateNaissance <= finSaison,
  ).length;

  const ventesTotal = ventes.reduce((sum, v) => sum + (v.prix ?? 0), 0);

  // « Autre » n'est pas représentatif de la santé financière de l'activité : exclu du solde, y
  // compris la part « Autre » à l'intérieur d'une facture Alimentation regroupant plusieurs lignes.
  const totalFactures = (type: Facture['type']) =>
    factures.filter((f) => f.type === type).reduce((sum, f) => sum + f.montant, 0);

  const boucles = vivantes.filter(
    (c) => c.numeroBoucle
  ).length;

  return {
    totalVivantes: vivantes.length,
    totalBoucles: boucles,
    chevres: nombre(CATEGORIE_ANIMAL.CHEVRE),
    boucs: nombre(CATEGORIE_ANIMAL.BOUC),
    cabrits: nombre(CATEGORIE_ANIMAL.CABRIT),
    cabritsAnnee,
    cabritsSaison,
    saisonDebut,
    ventesTotal,
    soldeFactures: ventesTotal + totalFactures(TYPE_FACTURE.EMISE) - totalFactures(TYPE_FACTURE.RECUE),
    kgParAnimalAlimentation: alimentation.kgParAnimal,
    gParAnimalParJour: alimentation.gParAnimalParJour,
  };
}
