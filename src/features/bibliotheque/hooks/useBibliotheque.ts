import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { lireBibliotheque } from '@/features/bibliotheque/repository';
import type { DocumentGenere } from '@/features/bibliotheque/types';

/**
 * Les documents déjà générés, relus à chaque retour sur l'écran (pour montrer ceux qui existent déjà), et `recharger` pour les relire tout de
 * suite après une génération (sans quitter l'écran).
 */
export function useBibliothequeRechargeable(): { documents: DocumentGenere[]; recharger: () => Promise<void> } {
  const [documents, setDocuments] = useState<DocumentGenere[]>([]);
  const recharger = useCallback(async () => {
    try {
      setDocuments(await lireBibliotheque());
    } catch {
      // La liste garde ce qu'elle montrait.
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      recharger();
    }, [recharger]),
  );
  return { documents, recharger };
}

/** Les documents déjà générés, relus à chaque retour sur l'écran. */
export function useBibliotheque(): DocumentGenere[] {
  return useBibliothequeRechargeable().documents;
}
