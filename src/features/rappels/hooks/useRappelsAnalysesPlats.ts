import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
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
  const charger = useCallback(
    () =>
      Promise.all([lireArchiveStock(), lireArchiveCommercial()])
        .then(([stock, vente]) => {
          setArchive(stock);
          setCommercial(vente);
        })
        .catch(() => undefined),
    [],
  );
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
            ...(commercial ? rappelsStockATourisme(commercial, archive, valides ?? [], todayISO()) : []),
            // Les démarches pour accueillir du public, tant qu'une démarche obligatoire manque.
            ...(commercial ? rappelsAccueilPublic(commercial, todayISO(), !!contratResponsabiliteCivile(contrats)) : []),
          ]
        : [],
    [archive, commercial, plat, savon, valides, contrats],
  );
  const valider = async (fabricationId: string) => {
    await enregistrerAnalyseDePlats(fabricationId, todayISO());
    await charger();
  };
  return { rappels, valider };
}
