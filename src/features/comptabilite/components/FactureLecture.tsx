import { nomObjetAssurance } from '@/features/settings/services/listesDeChoix';
import { useEffect, useState } from 'react';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { libelleVehicule, vehiculeDe } from '@/features/exploitation/services/flotte';
import { idsDesAnimauxAchetes } from '@/features/comptabilite/utils/ventes';
import type { ArchiveStock } from '@/features/stock/types';
import { libelleArticle } from '@/features/stock/services/stock';
import { lireArchiveStock } from '@/features/stock/repository';
import { Modal, ScrollView, Text } from 'react-native';
import { FormField } from '@/shared/components/FormField';
import { SelectField } from '@/shared/components/SelectField';
import { Interrupteur } from '@/shared/components/Interrupteur';
import { LigneProductionBulle } from '@/features/comptabilite/components/LigneProductionBulle';
import {
  lignesProductionFinales,
  ligneProductionVide,
  versLignesProductionForm,
  type LigneProductionForm,
} from '@/features/comptabilite/forms/lignesProduction';
import { listFournisseurs } from '@/features/fournisseurs/repository';
import type { Fournisseur } from '@/features/fournisseurs/types';
import { categorieFournisseurDe, offertAffiche, sansFactureAffichee } from '@/shared/dictionnaire/categoriesFournisseur';
import { OPTIONS_TAUX_TVA } from '@/features/comptabilite/utils/tva';
import { parseDecimal } from '@/shared/utils/nombres';
import { AnimauxEnvoyesListe } from '@/features/comptabilite/components/AnimauxEnvoyesListe';
import { Button } from '@/shared/components/Button';
import {
  ModeleFacture,
  listerNomsClients,
  listerNomsFournisseurs,
  type LigneModele,
} from '@/features/comptabilite/components/ModeleFacture';
import { formatDateFR } from '@/shared/utils/dates';
import {
  LABEL_ACTIVITE_COMPTABLE,
  LABEL_CATEGORIE_DEPENSE,
  LABEL_CATEGORIE_RECETTE,
  LABEL_VOLET_COOPERATIVE,
  LABEL_RUBRIQUE_MARCHANDISE,
  LABEL_NATURE_URSSAF,
  LABEL_TYPE_AIDE,
  LABEL_TYPE_ALIMENT,
  LABEL_UNITE_MARCHANDISE,
  LABEL_TYPE_CARBURANT,
  LABEL_UNITE_CONDITIONNEMENT,
} from '@/shared/textes/libelles';
import { type CompteComptable } from '@/shared/constants/planComptable';
import type { Facture, UniteConditionnement } from '@/features/comptabilite/types';
import { commonStyles } from '@/shared/styles/commonStyles';
import { CATEGORIE_DEPENSE, TYPE_ALIMENT, TYPE_FACTURE } from '@/shared/constants/comptabilite';
import { activiteFacture, activiteLigne, activitesFacture } from '@/features/comptabilite/utils/activite';
import { plusieursEspeces, especeCourante, type EspeceAnimale } from '@/shared/dictionnaire/animaux';
import { typesAlimentEspece } from '@/features/comptabilite/utils/alimentation';
import { ACTIVITE_COMMUNE } from '@/shared/constants/etablissements';
import { LigneAlimentationBulle } from '@/features/comptabilite/components/LigneAlimentationBulle';
import {
  lignesAlimentationFinales,
  ligneAlimentVide,
  versLignesAlimentationForm,
  type LigneAlimentForm,
} from '@/features/comptabilite/forms/lignesAlimentation';
import { useNomsMateriel } from '@/features/stock/hooks/useNomsMateriel';
import { TEXTES } from '@/shared/textes';

/** « 1 matelas », « 3 matelas », « 2 ballots » (matelas est invariable). */
function libelleUnite(unite: UniteConditionnement, nombre: number): string {
  const libelle = LABEL_UNITE_CONDITIONNEMENT[unite].toLowerCase();
  return nombre > 1 && !libelle.endsWith('s') ? `${libelle}s` : libelle;
}

interface Props {
  facture: Facture;
  compte?: CompteComptable;
  onModifier: () => void;
  /** Une facture de prestations : ses lignes se modifient et se retirent ici (la facture se met à jour aussitôt). */
  onLignesRecette?: (lignes: NonNullable<Facture['lignesRecette']>) => void | Promise<void>;
  /** Changer l'en-tête (le client, la date, le numéro) ou d'autres champs de la facture. */
  onMettreAJour?: (patch: Partial<Facture>) => void | Promise<void>;
  /** « + nouvelle ligne » : ajoute une ligne de la nature de la facture, dans cette facture (sans ouvrir une nouvelle écriture). Rend l'identifiant de la ligne créée, si elle s'ouvre tout de suite. */
  onAjouterLigne?: () => string | undefined;
}

/** Fiche d'une facture en lecture seule : informations générales puis détail par aliment/carburant. */
export function FactureLecture({ facture, onModifier, onLignesRecette, onMettreAJour, onAjouterLigne }: Props) {
  const nomsMateriel = useNomsMateriel();
  /** Le véhicule de la flotte que l'écriture concerne (sa plaque). */
  const { settings } = useAppSettings();
  const vehicule = vehiculeDe(settings.exploitation?.flotte, facture.vehiculeId);
  /** La prestation dont le détail est ouvert, et son brouillon (libellé, montant) avant « OK ». */
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [brouillon, setBrouillon] = useState<{ libelle: string; montant: string; taux: string }>({
    libelle: '',
    montant: '',
    taux: '',
  });
  /** L'inventaire, pour nommer les fournitures d'un achat de production. */
  const [archiveLecture, setArchiveLecture] = useState<ArchiveStock | null>(null);
  useEffect(() => {
    if (facture.lignesProduction?.length) lireArchiveStock().then(setArchiveLecture);
  }, [facture.lignesProduction]);
  /** Les fournisseurs : la catégorie du tiers d'un achat dit si sa dépense peut être non facturée, ou offerte. */
  const [fournisseursDuTiers, setFournisseursDuTiers] = useState<Fournisseur[]>([]);
  /** La fourniture d'un achat de production ouverte dans sa fenêtre : la liste en cours, son rang, et si elle est nouvelle. */
  /** L'achat d'alimentation ouvert dans sa fenêtre : la liste en cours, son rang, et s'il est nouveau. */
  const [alimentationOuverte, setAlimentationOuverte] = useState<{
    lignes: LigneAlimentForm[];
    index: number;
    nouvelle: boolean;
  } | null>(null);
  /** La fourniture d'un achat de production ouverte dans sa fenêtre : la liste en cours, son rang, et si elle est nouvelle. */
  const [fournitureOuverte, setFournitureOuverte] = useState<{
    lignes: LigneProductionForm[];
    index: number;
    nouvelle: boolean;
  } | null>(null);
  useEffect(() => {
    listFournisseurs().then(setFournisseursDuTiers).catch(() => undefined);
  }, []);

  // Une facture émise de prestations (ou d'autres recettes) : le modèle commun des factures (en-tête, lignes, totaux).
  if (facture.type === TYPE_FACTURE.EMISE && facture.lignesRecette?.length) {
    const lignesRecette = facture.lignesRecette;
    return (
      <>
        <ModeleFacture
          client={facture.tiers}
          chargerTiers={listerNomsClients}
          onAjouterLigne={() => {
            // La nouvelle prestation s'ouvre aussitôt, pour la saisir.
            const id = onAjouterLigne?.();
            if (!id) return;
            setBrouillon({ libelle: '', montant: '', taux: facture.tauxTva !== undefined ? String(facture.tauxTva) : '' });
            setOuverte(id);
          }}
          date={facture.date}
          numero={facture.numeroFacture}
          tauxParDefaut={facture.tauxTva}
          extrasEntete={
            facture.categorieRecette ? [`${TEXTES.comptabilite.factureLecture.categorieDeRecetteDeuxPoints}${LABEL_CATEGORIE_RECETTE[facture.categorieRecette]}`] : []
          }
          lignes={lignesRecette.map((ligne) => ({
            cle: ligne.id,
            titre: ligne.libelle,
            montant: ligne.montant,
            taux: ligne.tauxTva,
            onOuvrir: () => {
              const taux = ligne.tauxTva ?? facture.tauxTva;
              setBrouillon({
                libelle: ligne.libelle,
                montant: String(ligne.montant).replace('.', ','),
                taux: taux !== undefined ? String(taux) : '',
              });
              setOuverte(ligne.id);
            },
            onRetirer: () => void onLignesRecette?.(lignesRecette.filter((l) => l.id !== ligne.id)),
          }))}
          onChangerEnTete={(changement) =>
            void onMettreAJour?.({
              tiers: changement.client,
              date: changement.date,
              numeroFacture: changement.numero || undefined,
            })
          }
        />
        {/* Le détail de la prestation sélectionnée : son libellé et son montant TTC. */}
        <Modal visible={ouverte !== null} animationType="slide" onRequestClose={() => setOuverte(null)}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Text style={commonStyles.title}>{TEXTES.comptabilite.nouvelleEcriture.detailPrestation}</Text>
            <FormField
              label={TEXTES.comptabilite.nouvelleEcriture.libellePrestation}
              required
              value={brouillon.libelle}
              onChangeText={(libelle) => setBrouillon((b) => ({ ...b, libelle }))}
            />
            <FormField
              label={TEXTES.comptabilite.nouvelleEcriture.totalTtcDeLaLigne}
              required
              value={brouillon.montant}
              onChangeText={(montant) => setBrouillon((b) => ({ ...b, montant }))}
              keyboardType="decimal-pad"
            />
            <SelectField<string>
              label={TEXTES.commun.general.tauxDeTva}
              value={brouillon.taux}
              options={OPTIONS_TAUX_TVA}
              onChange={(taux) => setBrouillon((b) => ({ ...b, taux }))}
            />
            <Button
              label={TEXTES.comptabilite.nouvelleEcriture.ok}
              onPress={() => {
                void onLignesRecette?.(
                  lignesRecette.map((l) =>
                    l.id === ouverte
                      ? {
                          ...l,
                          libelle: brouillon.libelle,
                          montant: parseDecimal(brouillon.montant),
                          tauxTva: brouillon.taux ? Number(brouillon.taux) : undefined,
                        }
                      : l,
                  ),
                );
                setOuverte(null);
              }}
            />
          </ScrollView>
        </Modal>
      </>
    );
  }

  // Une facture d'achat ou de dépense : le même modèle que les autres factures. Son tiers et ses lignes se changent dans l'écran de modification ;
  // sa date et son numéro, d'un appui ici.
  const libelleAlimentation = (ligne: NonNullable<Facture['lignesAlimentation']>[number]): string => {
    const type = ligne.type === TYPE_ALIMENT.AUTRE && ligne.typeLibre ? ligne.typeLibre : LABEL_TYPE_ALIMENT[ligne.type];
    const conditionnement =
      ligne.nombreUnitesConditionnement && ligne.uniteConditionnement
        ? ` — ${ligne.nombreUnitesConditionnement} ${libelleUnite(ligne.uniteConditionnement, ligne.nombreUnitesConditionnement)}`
        : '';
    const nature =
      ligne.equipement || (ligne.type === TYPE_ALIMENT.AUTRE && nomsMateriel.equipement.has(ligne.typeLibre ?? ''))
        ? ` (${TEXTES.stock.sections.materiel})`
        : ligne.materiel || (ligne.type === TYPE_ALIMENT.AUTRE && nomsMateriel.materiel.has(ligne.typeLibre ?? ''))
          ? ` (${TEXTES.stock.onglets.materiel})`
          : plusieursEspeces() && activitesFacture(facture).length > 1
            ? ` (${LABEL_ACTIVITE_COMPTABLE[activiteLigne(facture, ligne)]})`
            : '';
    return `${type}${conditionnement}${nature}`;
  };
  /** Ce que la modale du tiers règle pour un achat : la dépense non facturée, et la dépense offerte par le fournisseur (selon sa catégorie). */
  const categorieDuTiers = categorieFournisseurDe(
    fournisseursDuTiers.find((x) => (x.nomEntreprise || x.nom) === facture.tiers)?.categorie,
  );
  const contenuModale = (
    <>
      {sansFactureAffichee(categorieDuTiers) ? (
        <Interrupteur
          label={TEXTES.comptabilite.nouvelleEcriture.depenseNonFacturee}
          value={!!facture.sansFacture}
          onChange={(sansFacture) => void onMettreAJour?.({ sansFacture: sansFacture || undefined })}
          note={TEXTES.comptabilite.nouvelleEcriture.depenseNonFactureeAide}
        />
      ) : null}
      {offertAffiche(categorieDuTiers) ? (
        <Interrupteur
          label={TEXTES.comptabilite.nouvelleEcriture.offertFournisseur}
          value={!!facture.offert}
          onChange={(offert) => void onMettreAJour?.({ offert: offert || undefined })}
          note={facture.offert ? TEXTES.comptabilite.nouvelleEcriture.offertFournisseurAide : undefined}
        />
      ) : null}
    </>
  );
  /** Les catégories dont les lignes s'ajoutent ici (un aliment, un carburant, une production, un article de la Chambre) : les autres n'en ont pas. */
  const lignesAjoutables =
    facture.categorieDepense === CATEGORIE_DEPENSE.ALIMENTATION ||
    facture.categorieDepense === CATEGORIE_DEPENSE.CARBURANT ||
    facture.categorieDepense === CATEGORIE_DEPENSE.PRODUCTION ||
    (facture.categorieDepense === CATEGORIE_DEPENSE.AUTRE && (facture.lignesChambre?.length ?? 0) > 0);
  /** L'espèce de la facture : celle de ses achats qui n'en précisent pas. */
  const especeFacture: EspeceAnimale =
    activiteFacture(facture) === ACTIVITE_COMMUNE ? especeCourante() : activiteFacture(facture);
  /** Ouvre la fenêtre d'un achat d'alimentation (son rang), ou d'un nouveau (rang -1). */
  const ouvrirAlimentation = (index: number) => {
    const base = versLignesAlimentationForm(facture);
    const nouvelle = index < 0;
    setAlimentationOuverte({
      lignes: nouvelle
        ? [...base, { ...ligneAlimentVide(typesAlimentEspece(especeFacture)[0]), tauxTva: facture.tauxTva }]
        : base,
      index: nouvelle ? base.length : index,
      nouvelle,
    });
  };
  /** Enregistre les achats d'alimentation de la facture : son montant est leur total. */
  const enregistrerAlimentations = (lignes: LigneAlimentForm[]) => {
    const finales = lignesAlimentationFinales(lignes, activiteFacture(facture), !!facture.offert);
    void onMettreAJour?.({ lignesAlimentation: finales, montant: finales.reduce((t, l) => t + l.montant, 0) });
  };
  const validerAlimentation = (ligne: LigneAlimentForm) => {
    if (!alimentationOuverte) return;
    const lignes = alimentationOuverte.lignes.map((l, i) => (i === alimentationOuverte.index ? ligne : l));
    setAlimentationOuverte(null);
    enregistrerAlimentations(lignes);
  };
  const retirerAlimentation = () => {
    if (!alimentationOuverte) return;
    const lignes = alimentationOuverte.lignes.filter((_, i) => i !== alimentationOuverte.index);
    setAlimentationOuverte(null);
    enregistrerAlimentations(lignes);
  };
  /** Ouvre la fenêtre d'une fourniture (son rang), ou d'une nouvelle (rang -1). */
  const ouvrirFourniture = (index: number) => {
    const base = versLignesProductionForm(facture);
    const nouvelle = index < 0;
    setFournitureOuverte({
      lignes: nouvelle ? [...base, ligneProductionVide()] : base,
      index: nouvelle ? base.length : index,
      nouvelle,
    });
  };
  /** Enregistre les fournitures de la facture : son montant est leur total. */
  const enregistrerFournitures = (lignes: LigneProductionForm[]) => {
    const finales = lignesProductionFinales(lignes, !!facture.offert);
    void onMettreAJour?.({ lignesProduction: finales, montant: finales.reduce((t, l) => t + l.montant, 0) });
  };
  const validerFourniture = (ligne: LigneProductionForm) => {
    if (!fournitureOuverte) return;
    const lignes = fournitureOuverte.lignes.map((l, i) => (i === fournitureOuverte.index ? ligne : l));
    setFournitureOuverte(null);
    enregistrerFournitures(lignes);
  };
  const retirerFourniture = () => {
    if (!fournitureOuverte) return;
    const lignes = fournitureOuverte.lignes.filter((_, i) => i !== fournitureOuverte.index);
    setFournitureOuverte(null);
    enregistrerFournitures(lignes);
  };
  const lignesModele: LigneModele[] = [
    ...(facture.lignesAlimentation ?? []).map((ligne, index) => ({
      cle: `alimentation-${index}`,
      titre: libelleAlimentation(ligne),
      montant: ligne.montant,
      taux: ligne.tauxTva,
      onOuvrir: () => ouvrirAlimentation(index),
    })),
    ...(facture.lignesProduction ?? []).map((ligne, index) => ({
      cle: `production-${index}`,
      titre: `${ligne.article && archiveLecture ? libelleArticle(ligne.article, archiveLecture) : TEXTES.comptabilite.lignesProductionEditor.horsStock}${ligne.quantite ? ` — ${String(ligne.quantite).replace('.', ',')}` : ''}`,
      montant: ligne.montant,
      taux: ligne.tauxTva,
      onOuvrir: () => ouvrirFourniture(index),
    })),
    ...(facture.lignesChambre ?? []).map((ligne, index) => ({
      cle: `chambre-${index}`,
      titre: ligne.libelle,
      montant: ligne.montant,
      onOuvrir: onModifier,
    })),
    ...(facture.lignesMarchandises ?? []).map((ligne, index) => ({
      cle: `marchandise-${index}`,
      titre: `${ligne.marchandise || LABEL_RUBRIQUE_MARCHANDISE[ligne.rubrique]}${
        ligne.quantite && ligne.unite
          ? ` — ${String(ligne.quantite).replace('.', ',')} ${LABEL_UNITE_MARCHANDISE[ligne.unite].toLowerCase()}`
          : ''
      } (${LABEL_RUBRIQUE_MARCHANDISE[ligne.rubrique]})`,
      montant: ligne.montant,
      onOuvrir: onModifier,
    })),
    ...(facture.lignesCarburant ?? []).map((ligne, index) => ({
      cle: `carburant-${index}`,
      titre: `${LABEL_TYPE_CARBURANT[ligne.type]}${ligne.litrage !== undefined ? ` — ${ligne.litrage} L` : ''}`,
      montant: ligne.montant,
      onOuvrir: onModifier,
    })),
  ];
  // Les autres informations de la facture, sous son en-tête.
  const extrasEntete: string[] = [
    `${TEXTES.comptabilite.factureLecture.typeDeuxPoints}${
      facture.type === TYPE_FACTURE.EMISE ? TEXTES.commun.general.factureEmise : TEXTES.commun.general.factureRecue
    }`,
    ...(facture.payee === false
      ? [
          facture.echeance
            ? TEXTES.comptabilite.tresorerie.paiement.enAttente(formatDateFR(facture.echeance))
            : TEXTES.comptabilite.tresorerie.paiement.enAttenteSansDate,
        ]
      : []),
    ...(plusieursEspeces()
      ? [
          `${TEXTES.comptabilite.activite.activiteDeuxPoints}${activitesFacture(facture)
            .map((a) => LABEL_ACTIVITE_COMPTABLE[a])
            .join(TEXTES.commun.general.separateurListe)}`,
        ]
      : []),
    ...(facture.offert ? [TEXTES.comptabilite.nouvelleEcriture.offertFournisseur] : []),
    ...(facture.categorieDepense
      ? [
          `${TEXTES.comptabilite.factureLecture.categorieDeDepenseDeuxPoints}${
            facture.categoriePerso ?? LABEL_CATEGORIE_DEPENSE[facture.categorieDepense] ?? facture.categorieDepense
          }`,
        ]
      : []),
    ...(facture.motif ? [`${TEXTES.flotte.motif.lecture}${facture.motif}`] : []),
    ...(facture.voletCooperative
      ? [
          `${TEXTES.production.lieux.groupement.champVolet.label} : ${LABEL_VOLET_COOPERATIVE[facture.voletCooperative as keyof typeof LABEL_VOLET_COOPERATIVE] ?? facture.voletCooperative}`,
        ]
      : []),
    ...(facture.objetAssurance
      ? [
          `${TEXTES.flotte.objetAssurance.label} : ${nomObjetAssurance(facture.objetAssurance, settings.exploitation?.listesPerso?.objetsAssurance)}`,
        ]
      : []),
    ...(vehicule ? [`${TEXTES.flotte.champ.lecture}${libelleVehicule(vehicule)}`] : []),
    ...(facture.categorieRecette ? [`${TEXTES.comptabilite.factureLecture.categorieDeRecetteDeuxPoints}${facture.categorieRecette}`] : []),
    ...(facture.natureUrssaf
      ? [`${TEXTES.comptabilite.nouvelleEcriture.natureUrssaf} : ${LABEL_NATURE_URSSAF[facture.natureUrssaf]}`]
      : []),
    ...(idsDesAnimauxAchetes(facture).length > 0
      ? [TEXTES.comptabilite.nouvelleEcriture.animauxAchetes.nAnimaux(idsDesAnimauxAchetes(facture).length)]
      : []),
    ...(facture.lignesCarburant?.length
      ? []
      : [
          ...(facture.typeCarburant
            ? [`${TEXTES.comptabilite.factureLecture.typeDeCarburantDeuxPoints}${LABEL_TYPE_CARBURANT[facture.typeCarburant]}`]
            : []),
          ...(facture.litrage !== undefined ? [`${TEXTES.comptabilite.factureLecture.litrageDeuxPoints}${facture.litrage} L`] : []),
        ]),
    ...(facture.typeAide ? [`${TEXTES.comptabilite.factureLecture.typeDAideDeuxPoints}${LABEL_TYPE_AIDE[facture.typeAide]}`] : []),
    ...(facture.typeAideLibre ? [`${TEXTES.comptabilite.factureLecture.precisionDeuxPoints}${facture.typeAideLibre}`] : []),
  ];

  return (
    <>
      <ModeleFacture
        client={facture.tiers}
        libelleClient={TEXTES.comptabilite.factureLecture.tiersDeuxPoints.replace(/\s*:\s*$/, '')}
        chargerTiers={listerNomsFournisseurs}
        date={facture.date}
        numero={facture.description}
        extrasEntete={extrasEntete}
        tauxParDefaut={facture.tauxTva}
        lignes={lignesModele}
        montantSansLignes={facture.montant}
        onAjouterLigne={
          lignesAjoutables
            ? facture.categorieDepense === CATEGORIE_DEPENSE.PRODUCTION
              ? () => ouvrirFourniture(-1)
              : facture.categorieDepense === CATEGORIE_DEPENSE.ALIMENTATION
                ? () => ouvrirAlimentation(-1)
                : (onAjouterLigne ?? onModifier)
            : undefined
        }
        tiersVerrouille={lignesModele.length > 0}
        contenuModale={contenuModale}
        onChangerEnTete={(changement) =>
          void onMettreAJour?.({
            tiers: changement.client,
            date: changement.date,
            description: changement.numero || undefined,
          })
        }
      />
      <AnimauxEnvoyesListe facture={facture} />
      {alimentationOuverte ? (
        <LigneAlimentationBulle
          key={alimentationOuverte.lignes[alimentationOuverte.index]?.key}
          ligne={alimentationOuverte.lignes[alimentationOuverte.index]}
          numero={alimentationOuverte.index + 1}
          especeFacture={especeFacture}
          tauxDefaut={facture.tauxTva}
          offerte={!!facture.offert}
          sousTitre={`${facture.tiers} · facture ${facture.description ?? ''}`}
          onValider={validerAlimentation}
          onSupprimer={alimentationOuverte.nouvelle ? undefined : retirerAlimentation}
          onFermer={() => setAlimentationOuverte(null)}
        />
      ) : null}
      {fournitureOuverte ? (
        <LigneProductionBulle
          key={fournitureOuverte.lignes[fournitureOuverte.index]?.key}
          ligne={fournitureOuverte.lignes[fournitureOuverte.index]}
          numero={fournitureOuverte.index + 1}
          tauxParDefaut={facture.tauxTva}
          onValider={validerFourniture}
          onSupprimer={fournitureOuverte.nouvelle ? undefined : retirerFourniture}
          onFermer={() => setFournitureOuverte(null)}
        />
      ) : null}
    </>
  );
}
