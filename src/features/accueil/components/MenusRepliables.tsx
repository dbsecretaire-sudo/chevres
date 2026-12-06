import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { BlocListe } from '@/shared/components/BlocListe';

interface EtatMenus {
  /** Vrai si le groupe de ce titre est déplié. */
  estOuvert: (titre: string) => boolean;
  /** Déplie ou replie le groupe de ce titre (les autres restent, sauf en mode « plusieurs » non coché). */
  basculer: (titre: string) => void;
}

const MenusContext = createContext<EtatMenus | null>(null);

/**
 * Des groupes de menus qui se replient : tout `GroupeAccueil` placé dedans se replie d'un appui sur son titre. Replié au départ.
 * Par défaut un seul groupe reste déplié à la fois ; avec `plusieurs`, on peut tous les déplier (la page « Soin / traitement »).
 * Hors de ce cadre, un groupe reste déplié.
 */
export function MenusRepliables({ children, plusieurs = false }: PropsWithChildren<{ plusieurs?: boolean }>) {
  const [ouverts, setOuverts] = useState<string[]>([]);
  const valeur = useMemo<EtatMenus>(
    () => ({
      estOuvert: (titre) => ouverts.includes(titre),
      basculer: (titre) =>
        setOuverts((actuels) =>
          actuels.includes(titre) ? actuels.filter((t) => t !== titre) : plusieurs ? [...actuels, titre] : [titre],
        ),
    }),
    [ouverts, plusieurs],
  );
  // Les groupes forment un seul bloc blanc, séparés par des traits gris (comme une liste d'items).
  return (
    <MenusContext.Provider value={valeur}>
      <BlocListe>{children}</BlocListe>
    </MenusContext.Provider>
  );
}

/** L'état des menus repliables autour de ce groupe, ou rien hors d'un `MenusRepliables`. */
export const useMenusRepliables = (): EtatMenus | null => useContext(MenusContext);
