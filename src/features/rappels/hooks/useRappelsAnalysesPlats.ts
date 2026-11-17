import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { estPetitLe, listTousLesAnimauxDeLEspece } from '@/features/cheptel/repository/chevres';
import type { Chevre } from '@/features/cheptel/types';
import { especeDe } from '@/features/cheptel/utils/espece';
import { cleArticle } from '@/features/stock/services/stock';
import { GENRE_ARTICLE, ROLE_VIANDE } from '@/shared/constants/stock';
import { STATUT_CHEVRE } from '@/shared/constants/cheptel';
import { lireArchiveCommercial } from '@/features/commercial/repository';
import { contratResponsabiliteCivile, rappelsAccueilPublic } from '@/features/commercial/services/accueilPublic';
import { rappelsStockATourisme } from '@/features/commercial/services/stockATourisme';
import type { ArchiveCommercial } from '@/features/commercial/types';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { rappelsAnalysesPlats } from '@/features/stock/services/analysesPlats';
import { rappelsDossiersSavons } from '@/features/stock/services/dossiersSavons';
import { enregistrerAnalyseDePlats } from '@/features/stock/services/lots';
import { lireArchiveStock } from '@/features/stock/repository';
import type { ArchiveStock } from '@/features/stock/types';
import { useNiveauxStock } from '@/features/stock/hooks/useNiveauxStock';
import { todayISO } from '@/shared/utils/dates';

/**
 * Les échantillons de plats préparés et de savons à envoyer à un laboratoire d'analyses, relus à chaque retour sur l'écran : une ligne par fabrication dont il reste
 * des lots en stock, à l'intervalle réglé dans leur liste. S'y ajoutent les dossiers réglementaires de savons incomplets (rien à valider : on les complète). `valider` note l'envoi du jour : l'analyse suivante se compte à partir de lui.
 */
export function useRappelsAnalysesPlats() {
  const plat = useAppSettings().settings.exploitation?.joursEntreAnalysesPlats;
  const savon = useAppSettings().settings.exploitation?.joursEntreAnalysesSavons;
  const valides = useAppSettings().settings.exploitation?.rappelsValides;
  const contrats = useAppSettings().settings.exploitation?.contratsAssurance;
  const [archive, setArchive] = useState<ArchiveStock | null>(null);
  const [commercial, setCommercial] = useState<ArchiveCommercial | null>(null);
  // Le stock tel que la fiche de commande le montre (naissances et ventes du cheptel comprises).
  const niveaux = useNiveauxStock();
  const [animaux, setAnimaux] = useState<Chevre[]>([]);
  const charger = useCallback(
    () =>
      Promise.all([lireArchiveStock(), lireArchiveCommercial(), listTousLesAnimauxDeLEspece()])
        .then(([stock, vente, tous]) => {
          setArchive(stock);
          setCommercial(vente);
          setAnimaux(tous);
        })
        .catch(() => undefined),
    [],
  );
  // Les animaux réservés par chaque bon, par article : ce qu'un bon a déjà de prêt (le manque se compte à partir de lui).
  const reservesDuBon = useMemo(() => {
    const parBon = new Map<string, Map<string, number>>();
    for (const a of animaux) {
      const bon = a.reservation?.commandeId;
      if (!bon || (a.statut !== STATUT_CHEVRE.VIVANTE && a.statut !== STATUT_CHEVRE.ABATTOIR)) continue;
      const role = estPetitLe(a) ? ROLE_VIANDE.JEUNE : ROLE_VIANDE.VIVANT;
      const article = cleArticle(GENRE_ARTICLE.VIANDE, `${especeDe(a)}_${role}`);
      const compte = parBon.get(bon) ?? new Map<string, number>();
      compte.set(article, (compte.get(article) ?? 0) + 1);
      parBon.set(bon, compte);
    }
    return (commandeId: string) => parBon.get(commandeId) ?? new Map<string, number>();
  }, [animaux]);
  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );
  const rappels = useMemo(
    () =>
      archive
        ? [
            ...rappelsAnalysesPlats(archive, { plat, savon }, todayISO()),
            ...rappelsDossiersSavons(archive, todayISO()),
            // Le stock à préparer pour les visites et les commandes des jours qui viennent.
            ...(commercial
              ? rappelsStockATourisme(commercial, archive, valides ?? [], todayISO(), undefined, niveaux, reservesDuBon)
              : []),
            // Les démarches pour accueillir du public, tant qu'une démarche obligatoire manque.
            ...(commercial ? rappelsAccueilPublic(commercial, todayISO(), !!contratResponsabiliteCivile(contrats)) : []),
          ]
        : [],
    [archive, commercial, plat, savon, valides, contrats, niveaux, reservesDuBon],
  );
  const valider = async (fabricationId: string) => {
    await enregistrerAnalyseDePlats(fabricationId, todayISO());
    await charger();
  };
  return { rappels, valider };
}
