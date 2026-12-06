import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { router } from 'expo-router';
import { lireConnexion } from '@/features/sync/synchronisation';
import { ROLE } from '@/shared/constants/roles';
import type { ValeurDe } from '@/shared/constants/valeurDe';
import { definirModeSimple } from '@/shared/hooks/useModeSimple';
import { afficheSobre } from '@/shared/utils/affichage';
import { estBureau } from '@/shared/utils/plateforme';

type Role = ValeurDe<typeof ROLE>;

interface RoleContextValue {
  /** Le mode de cette exploitation ; absent seulement le temps que le compte soit lu. */
  role: Role | undefined;
  choisir: (role: Role | undefined) => void;
  /** Bascule entre le mode normal et le mode avancé (l'option de l'avatar, pour le modérateur et l'administrateur). */
  basculerDeMode: () => void;
  /** Vrai pour un compte « utilisateur » (donné par le modérateur) : mode normal toujours, sans choix. */
  estCompteUtilisateur: boolean;
}

const RoleContext = createContext<RoleContextValue | undefined>(undefined);

/**
 * Le mode de cette exploitation. Il n'y a plus d'écran « Quel mode ? » : le mode par défaut est le mode avancé pour le modérateur et l'administrateur,
 * le mode normal pour le compte « utilisateur » ; l'avatar permet de basculer. Le poste Windows et l'affichage sobre (le poste de comptabilité)
 * restent en mode avancé.
 */
export function RoleProvider({ children }: PropsWithChildren) {
  const [role, setRole] = useState<Role | undefined>(estBureau() || afficheSobre() ? ROLE.SECRETAIRE : undefined);
  const [estCompteUtilisateur, setEstCompteUtilisateur] = useState(false);
  // Le mode par défaut dépend du compte. Le compte « utilisateur » reste en mode normal : il n'a ni le mode avancé, ni le choix de l'exploitation.
  useEffect(() => {
    lireConnexion()
      .catch(() => null)
      .then((connexion) => {
        const utilisateur = connexion?.role === 'utilisateur';
        setEstCompteUtilisateur(utilisateur);
        if (utilisateur) setRole(ROLE.BERGER);
        else setRole((actuel) => actuel ?? ROLE.SECRETAIRE);
      });
  }, []);
  const basculerDeMode = useCallback(() => {
    if (estCompteUtilisateur) return;
    setRole((actuel) => (actuel === ROLE.BERGER ? ROLE.SECRETAIRE : ROLE.BERGER));
    // Chaque mode a son accueil : sans ce retour, l'écran ouvert (celui du mode quitté) reste affiché.
    router.replace('/');
  }, [estCompteUtilisateur]);
  // Les composants partagés (le bouton « + »…) savent ainsi que le mode normal est choisi.
  useEffect(() => {
    definirModeSimple(role === ROLE.BERGER);
    return () => definirModeSimple(false);
  }, [role]);
  return (
    <RoleContext.Provider value={{ role, choisir: setRole, basculerDeMode, estCompteUtilisateur }}>{children}</RoleContext.Provider>
  );
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole doit être utilisé dans un RoleProvider');
  return ctx;
}
