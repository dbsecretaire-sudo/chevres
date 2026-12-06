import { useEffect, useState } from 'react';

/**
 * Les pages qui ouvrent un titre (ses lignes, sans les tuiles) : chacune signale, par son adresse, son retour aux tuiles.
 * L'en-tête s'en sert pour poser la flèche à gauche du titre ; un appui sur l'onglet du bas referme tous les titres ouverts.
 */

/** Le retour aux tuiles de chaque page dont un titre est ouvert, par adresse. */
const titresOuverts = new Map<string, () => void>();
/** Les lecteurs (l'en-tête) à prévenir quand un titre s'ouvre ou se ferme. */
const auChangement = new Set<() => void>();
/** Les pages à prévenir d'un appui sur un onglet du bas (et qui referment leur titre). */
const ecouteurs = new Set<() => void>();

const prevenir = () => auChangement.forEach((ecouteur) => ecouteur());

/** Une page signale son titre ouvert (avec la façon de le refermer) ou qu'il est fermé (`null`). */
export function signalerTitreOuvert(adresse: string, fermer: (() => void) | null): void {
  if (fermer) titresOuverts.set(adresse, fermer);
  else titresOuverts.delete(adresse);
  prevenir();
}

/** Le retour aux tuiles de la page à cette adresse, si un titre y est ouvert (sinon rien). */
export function useRetourAuxTuilesDe(adresse: string): (() => void) | undefined {
  const [, actualiser] = useState(0);
  useEffect(() => {
    const lecteur = () => actualiser((n) => n + 1);
    auChangement.add(lecteur);
    return () => {
      auChangement.delete(lecteur);
    };
  }, []);
  return titresOuverts.get(adresse);
}

/** S'abonne à un appui sur un onglet du bas ; rend la fonction qui se désabonne. */
export function ecouterRetourAuxTuiles(ecouteur: () => void): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

/** Ramène toutes les pages ouvertes à leurs tuiles (un appui sur l'onglet de la page). */
export function revenirAuxTuiles(): void {
  ecouteurs.forEach((ecouteur) => ecouteur());
}
