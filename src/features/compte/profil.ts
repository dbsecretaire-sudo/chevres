import { appeler } from '@/features/sync/synchronisation';

/**
 * Le pseudo du compte est son nom d'utilisateur, enregistré sur le serveur (le même que dans Administration) : il suit le compte sur
 * tous les appareils. Sans pseudo, c'est l'identifiant du compte qui s'affiche.
 */

/** La longueur maximale d'un pseudo. */
export const LONGUEUR_PSEUDO_MAX = 40;

/** Le pseudo du compte, tel que le serveur le donne. Undefined s'il n'y en a pas, ou si le serveur ne répond pas. */
export async function lirePseudo(jeton: string, identifiant: string): Promise<string | undefined> {
  try {
    const reponse = await appeler('utilisateurs', 'GET', { jeton });
    if (reponse.statut !== 200) return undefined;
    const compte = (reponse.json.utilisateurs ?? []).find((c: { identifiant: string }) => c.identifiant === identifiant);
    return typeof compte?.nom === 'string' && compte.nom !== '' ? compte.nom : undefined;
  } catch {
    return undefined;
  }
}

/** Enregistre le pseudo sur le serveur (rogné, tronqué). Un pseudo vide le retire. Rend le message d'erreur, ou null si c'est enregistré. */
export async function enregistrerPseudo(jeton: string, identifiant: string, pseudo: string): Promise<string | null> {
  try {
    const reponse = await appeler('nommer', 'POST', {
      jeton,
      corps: { identifiant, nom: pseudo.trim().slice(0, LONGUEUR_PSEUDO_MAX) },
    });
    return reponse.statut === 200 ? null : (reponse.json.erreur ?? 'Enregistrement impossible.');
  } catch {
    return 'Serveur injoignable : le pseudo n’est pas enregistré.';
  }
}

/** Le nom à afficher : le pseudo s'il existe, sinon l'identifiant du compte. */
export function nomAffiche(pseudo: string | undefined, identifiant: string): string {
  return pseudo && pseudo.length > 0 ? pseudo : identifiant;
}
