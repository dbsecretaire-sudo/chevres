import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  dernieresMisesBasParMere,
  listChevresHistorique,
  listChevresVivantes,
} from '@/features/cheptel/repository/chevres';
import type { Chevre } from '@/features/cheptel/types';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import {
  CRITERES_PRECIS_VIDES,
  LABEL_STATUT_VIDE,
  CAUSES_DE_LA_MORT,
  anneesDesFiltres,
  bouclesDuFiltreLot,
  filtrerEtTrierCheptel,
  type CriteresCheptel,
  type CriteresPrecis,
  type FiltreLot,
  type StatutFiltre,
  type Tri,
} from '@/features/cheptel/utils/filtresCheptel';
import { useLots } from '@/features/lots-animaux/hooks/useLots';
import { FILTRE_CATEGORIE_CHEPTEL, FILTRE_STATUT_CHEPTEL, TRI_CHEPTEL } from '@/shared/constants/cheptel';
import { ETAT_CONSERVE } from '@/shared/constants/etatConserve';
import { useEtatConserve } from '@/features/etablissements/hooks/useEtatConserve';
import { CATEGORIE_LOT } from '@/shared/constants/lots';
import { TEXTES } from '@/shared/textes';
import { currentYear } from '@/shared/utils/dates';

/** État de la liste du cheptel : chargement, filtres, tri, recherche et libellés dérivés. */
export function useListeCheptel() {
  // L'espèce active : la liste se recharge quand elle change, sans que l'écran soit recréé.
  const { espece } = useEtablissement();
  const [chevres, setChevres] = useState<Chevre[]>([]);
  const [misesBas, setMisesBas] = useState<Record<string, string>>({});
  // La recherche et les filtres sont gardés quand on ouvre une fiche : au retour sur la liste, ils sont toujours là.
  const [recherche, setRecherche] = useEtatConserve(ETAT_CONSERVE.CHEPTEL_RECHERCHE, '');
  const [statutFiltre, setStatutFiltre] = useEtatConserve<StatutFiltre>(
    ETAT_CONSERVE.CHEPTEL_STATUT,
    FILTRE_STATUT_CHEPTEL.VIVANTE,
  );
  const [causes, setCauses] = useEtatConserve<StatutFiltre[]>(ETAT_CONSERVE.CHEPTEL_CAUSES, []);
  // Plus de filtre par catégorie dans la fenêtre : la liste montre toutes les catégories.
  const categorieFiltre = FILTRE_CATEGORIE_CHEPTEL.TOUT;
  const [tri, setTri] = useEtatConserve<Tri>(ETAT_CONSERVE.CHEPTEL_TRI, TRI_CHEPTEL.BOUCLE);
  const [precis, setPrecis] = useEtatConserve<CriteresPrecis>(
    ETAT_CONSERVE.CHEPTEL_CRITERES,
    CRITERES_PRECIS_VIDES,
  );
  // Le lot de reproduction ou d'avortement choisi : les animaux qui y figurent (une année, ou toutes).
  const [lotFiltre, setLotFiltre] = useEtatConserve<FiltreLot | null>(ETAT_CONSERVE.CHEPTEL_LOT, null);
  const { lots: lotsDeLExploitation } = useLots();
  const anneesFiltres = useMemo(
    () => anneesDesFiltres(chevres, misesBas, lotsDeLExploitation),
    [chevres, misesBas, lotsDeLExploitation],
  );

  const charger = useCallback(async () => {
    const [vivantes, sorties, misesBasParMere] = await Promise.all([
      listChevresVivantes(),
      listChevresHistorique(),
      dernieresMisesBasParMere(),
    ]);
    setChevres([...vivantes, ...sorties]);
    setMisesBas(misesBasParMere);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [espece]);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );

  const triActif: Tri = tri;

  // Les causes de la mort ne valent que pour Mort ou Tout : pour Vivant, elles sont désactivées (et vidées).
  const causesActives = useMemo(
    () => (statutFiltre === FILTRE_STATUT_CHEPTEL.VIVANTE ? [] : causes),
    [statutFiltre, causes],
  );

  const bouclesLot = useMemo(
    () => (lotFiltre ? bouclesDuFiltreLot(lotsDeLExploitation, lotFiltre) : null),
    [lotsDeLExploitation, lotFiltre],
  );

  // Tous les critères de la liste, d'un bloc.
  const criteres = useMemo<CriteresCheptel>(
    () => ({ recherche, statutFiltre, causes: causesActives, categorieFiltre, triActif, bouclesLot, ...precis }),
    [recherche, statutFiltre, causesActives, categorieFiltre, triActif, bouclesLot, precis],
  );

  const filtrees = useMemo(() => filtrerEtTrierCheptel(chevres, criteres, misesBas), [chevres, criteres, misesBas]);

  const majPrecis = (patch: Partial<CriteresPrecis>) => setPrecis((p) => ({ ...p, ...patch }));

  /**
   * Les nombres entre parenthèses : pour chaque cause de la mort et chaque catégorie de filtre, le nombre d'animaux qui correspondraient
   * avec les autres filtres actifs (la recherche, les dates, le statut…). Les choix d'un même groupe exclusif (présence, renouvellement,
   * semestre, lot) sont mis de côté, puisqu'ils se remplacent : chaque compte les rajoute à son tour.
   */
  const compteurs = useMemo(() => {
    const sansExclusifs: CriteresCheptel = {
      ...criteres,
      triActif: TRI_CHEPTEL.BOUCLE,
      anneePresence: '',
      anneeRenouv: '',
      semestreMiseBas: '',
      anneeMiseBas: '',
      semestreSuivant: '',
      bouclesLot: null,
    };
    const compte = (surcharge: Partial<CriteresCheptel>) =>
      filtrerEtTrierCheptel(chevres, { ...sansExclusifs, ...surcharge }, misesBas);
    return {
      causes: Object.fromEntries(
        CAUSES_DE_LA_MORT.map((cause) => [
          cause.value,
          compte({ statutFiltre: FILTRE_STATUT_CHEPTEL.TOUT, causes: [cause.value] }).length,
        ]),
      ) as Record<StatutFiltre, number>,
      categories: {
        // Présents : l'année choisie, ou l'année courante.
        presence: compte({ triActif: TRI_CHEPTEL.ANNEE, anneePresence: precis.anneePresence || String(currentYear()) })
          .length,
        renouvellement: compte({ triActif: TRI_CHEPTEL.RENOUVELLEMENT, anneeRenouv: precis.anneeRenouv }).length,
        // Semestre : les animaux dont la mise bas est connue, dans le semestre choisi (ou tous).
        semestre: compte({
          semestreMiseBas: precis.semestreMiseBas,
          anneeMiseBas: precis.anneeMiseBas,
          semestreSuivant: precis.semestreSuivant,
        }).filter((c) => !!c.numeroBoucle && !!misesBas[c.numeroBoucle]).length,
        reproduction: compte({
          bouclesLot: bouclesDuFiltreLot(lotsDeLExploitation, { categorie: CATEGORIE_LOT.REPRODUCTION, annee: '' }),
        }).length,
        avortement: compte({
          bouclesLot: bouclesDuFiltreLot(lotsDeLExploitation, { categorie: CATEGORIE_LOT.AVORTEMENT, annee: '' }),
        }).length,
      },
    };
  }, [criteres, chevres, misesBas, lotsDeLExploitation, precis]);
  const nombreParFiltreLot = compteurs.categories;
  const nombreParCause = compteurs.causes;

  /** Choisit Vivant, Mort ou Tout ; Vivant vide les causes de la mort et la date de sortie. */
  const choisirStatut = (valeur: StatutFiltre) => {
    setStatutFiltre(valeur);
    if (valeur === FILTRE_STATUT_CHEPTEL.VIVANTE) {
      setCauses([]);
      majPrecis({ modeSortie: '', anneeSortie: '', dateSortie: '' });
    }
  };

  /** Coche ou décoche une cause de la mort. */
  const basculerCause = (cause: StatutFiltre, cochee: boolean) =>
    setCauses((actuelles) =>
      cochee ? [...actuelles.filter((c) => c !== cause), cause] : actuelles.filter((c) => c !== cause),
    );

  /** Vrai quand un filtre s'écarte de l'affichage d'origine (les vivantes, toutes catégories, triées par boucle). */
  const filtresActifs =
    statutFiltre !== FILTRE_STATUT_CHEPTEL.VIVANTE ||
    causesActives.length > 0 ||
    tri !== TRI_CHEPTEL.BOUCLE ||
    lotFiltre !== null ||
    Object.values(precis).some((v) => v !== '');
  /** Revient à l'affichage d'origine (la recherche reste : elle a son propre champ). */
  const reinitialiserFiltres = () => {
    setStatutFiltre(FILTRE_STATUT_CHEPTEL.VIVANTE);
    setCauses([]);
    setTri(TRI_CHEPTEL.BOUCLE);
    setLotFiltre(null);
    setPrecis(CRITERES_PRECIS_VIDES);
  };

  const suffixeStatut =
    causesActives.length === 1
      ? ` ${LABEL_STATUT_VIDE[causesActives[0]]}`
      : causesActives.length > 1 || statutFiltre === FILTRE_STATUT_CHEPTEL.TOUT
        ? ''
        : ` ${LABEL_STATUT_VIDE[statutFiltre]}`;
  const titreListeVide = TEXTES.cheptel.listeCheptel.aucunAnimalSuffixestatut(suffixeStatut);

  return {
    filtrees,
    recherche,
    setRecherche,
    statutFiltre,
    choisirStatut,
    causes: causesActives,
    basculerCause,
    nombreParCause,
    nombreParFiltreLot,
    triActif,
    setTri,
    lotFiltre,
    setLotFiltre,
    anneesFiltres,
    precis,
    majPrecis,
    filtresActifs,
    reinitialiserFiltres,
    titreListeVide,
  };
}

export type EtatListeCheptel = ReturnType<typeof useListeCheptel>;
