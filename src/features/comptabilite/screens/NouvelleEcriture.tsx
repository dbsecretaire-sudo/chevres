import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/shared/components/Card';
import { ChampPaiement } from '@/features/comptabilite/components/ChampPaiement';
import { ajouterMois } from '@/features/comptabilite/services/tresorerie';
import { categorieClientDe, pasEncaisseeAffichee } from '@/shared/dictionnaire/categoriesClient';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { Screen } from '@/shared/components/Screen';
import { DateField } from '@/shared/components/DateField';
import { Button } from '@/shared/components/Button';
import { InfoModal } from '@/shared/components/InfoModal';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { precocherFraisTouristiques } from '@/features/comptabilite/services/fraisTouristiques';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { ATELIER } from '@/shared/constants/ateliers';
import { LigneFiltres } from '@/features/etablissements/components/LigneFiltres';
import { YearPicker } from '@/shared/components/YearPicker';
import { colors } from '@/shared/theme/colors';
import { useAjoutTabBarBleu } from '@/shared/hooks/useAjoutTabBarBleu';
import { AccentColorProvider } from '@/shared/theme/AccentColorContext';
import {
  SectionDepenseContact,
  SectionDepenseDate,
  SectionDepenseDetail,
  SectionDepenseMontant,
} from '@/features/comptabilite/components/ecriture/SectionDepense';
import { BarreEtapes } from '@/shared/components/BarreEtapes';
import { ChoixPastilles } from '@/shared/components/ChoixPastilles';
import {
  SectionRecetteContact,
  SectionRecetteVente,
} from '@/features/comptabilite/components/ecriture/SectionRecette';
import { ResumeEcriture } from '@/features/comptabilite/components/ecriture/ResumeEcriture';
import { SelectModal } from '@/shared/components/SelectModal';
import { lireArchiveCommercial } from '@/features/commercial/repository';
import { commandeOuverte, totalCommande, totalLigne } from '@/features/commercial/services/commandes';
import { tvaDuTtc } from '@/features/comptabilite/utils/tva';
import type { Commande } from '@/features/commercial/types';
import {
  elementsAFacturer,
  estLigneDeViande,
  type ElementACommande,
} from '@/features/commercial/services/commandes';
import { roleDeLaViande } from '@/features/stock/services/stock';
import { lireArchiveStock } from '@/features/stock/repository';
import { listTousLesAnimauxDeLEspece } from '@/features/cheptel/repository/chevres';
import { reservesDeLaCommande } from '@/features/cheptel/services/reservations';
import { etatCommunDesReservations } from '@/features/commercial/services/reservations';
import type { Chevre } from '@/features/cheptel/types';
import { SelectModalMultiple } from '@/shared/components/SelectModalMultiple';
import { estUnAbattoir } from '@/features/fournisseurs/services/abattoirs';
import { useNouvelleEcriture } from '@/features/comptabilite/hooks/useNouvelleEcriture';
import type { CategorieDepense, CategorieRecette, TypeFacture } from '@/features/comptabilite/types';
import {
  CATEGORIE_DEPENSE,
  CATEGORIE_RECETTE,
  OBJET_ASSURANCE,
  TYPE_FACTURE,
  VOLET_COOPERATIVE,
} from '@/shared/constants/comptabilite';
import { toutesLesAnneesConnues } from '@/shared/storage/annees';
import { currentYear, formatMontant, todayISO } from '@/shared/utils/dates';
import { CATEGORIE_FOURNISSEUR } from '@/shared/constants/fournisseurs';
import { categorieFournisseurDe } from '@/shared/dictionnaire/categoriesFournisseur';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const OPTIONS_TYPE = [
  { value: TYPE_FACTURE.RECUE, label: TEXTES.commun.general.debit },
  { value: TYPE_FACTURE.EMISE, label: TEXTES.commun.general.credit },
];

export default function NouvelleFacture() {
  useAjoutTabBarBleu();
  const params = useLocalSearchParams<{
    type?: TypeFacture;
    categorie?: CategorieRecette;
    abattoir?: string;
    facture?: string;
    /** Le client d'ouverture (sa fiche) et les animaux à vendre (leurs identifiants séparés par « ; »), depuis la réservation. */
    client?: string;
    animaux?: string;
    /** Des lots à vendre (identifiants séparés par « ; »), leur produit (« fromage:frais ») et son nom. */
    fromages?: string;
    produit?: string;
    produitLibelle?: string;
    /** L'état des animaux (depuis leur réservation) : « vivants » ou « morts ». */
    etat?: string;
    /** « vivants » : la vente d'un départ d'animaux vivants (liste des ventes ou assistant du lot) ; ses animaux et sa catégorie sont verrouillés. */
    depart?: string;
    /** Le numéro de la facture à laquelle on ajoute ce produit (depuis la fiche de la facture). */
    numero?: string;
    /** Le document de la facture à laquelle on ajoute ce produit, quand elle n'a pas de numéro. */
    groupe?: string;
    /** Un bon de commande à transformer en vente tout de suite (depuis la validation de la préparation). */
    commande?: string;
    /** Seulement ces lignes du bon (identifiants séparés par « ; ») : la facturation depuis les lots d'un produit. */
    lignes?: string;
    /** « vente » : s'ouvre sur la 2e étape (ce qui est vendu ou acheté), sans passer par le contact : le didacticiel y montre ses champs. */
    etape?: string;
    /** La catégorie de dépense d'ouverture (une facture reçue) : le didacticiel y montre ses champs. */
    depense?: string;
    /** Le lot d'abattoir à facturer (depuis son assistant) : sa dépense se rattache à lui, sans choisir d'animaux. */
    lot?: string;
    /** Le contact (fournisseur) choisi d'office : l'abattoir du lot. */
    fournisseur?: string;
    /** Le motif d'office (la résiliation d'une assurance : le trop-perçu de prime). */
    motif?: string;
    /** Le volet d'une association ou d'une coopérative agricole, choisi d'office (depuis la page du groupement). */
    volet?: string;
    /** Ce qu'une assurance couvre, choisi d'office (« vehicule », depuis la fiche d'un véhicule). */
    objet?: string;
    /** Le véhicule de la flotte choisi d'office (depuis sa fiche : une réparation, une prime d'assurance). */
    vehicule?: string;
    /** L'atelier choisi d'office (« agritourisme », depuis la page de l'office de tourisme : la facture arrive cochée comme frais touristique). */
    atelier?: string;
    /** « 1 » : le premier contact de catégorie Abattoir est choisi d'office (amener des animaux à l'abattoir : « Suivant » mène au choix des animaux). */
    abattoirContact?: string;
  }>();
  // La catégorie de recette d'ouverture : seulement une catégorie connue.
  const categorie = (Object.values(CATEGORIE_RECETTE) as string[]).includes(params.categorie ?? '')
    ? params.categorie
    : undefined;
  const e = useNouvelleEcriture(
    params.type,
    categorie,
    params.abattoir,
    params.facture === 'non',
    params.client,
    params.animaux ? params.animaux.split(';').filter(Boolean) : undefined,
    params.fromages
      ? {
          fromages: params.fromages.split(';').filter(Boolean),
          produit: params.produit,
          libelle: params.produitLibelle,
        }
      : undefined,
    params.etat,
    params.lot,
    params.depart === 'vivants',
    params.numero,
    params.groupe,
  );
  // La catégorie de dépense demandée par l'adresse (une catégorie connue) : elle se choisit d'office, et change quand l'adresse en demande une autre.
  const [depenseVue, setDepenseVue] = useState<string | undefined>(undefined);
  if (params.depense !== depenseVue) {
    setDepenseVue(params.depense);
    if (params.depense && (Object.values(CATEGORIE_DEPENSE) as string[]).includes(params.depense))
      e.changerCategorieDepense(params.depense as CategorieDepense);
  }
  // Amener des animaux à l'abattoir : une fois la dépense « Animaux vivants (sortie) » choisie, le premier abattoir des contacts est sélectionné.
  const [abattoirChoisi, setAbattoirChoisi] = useState(false);
  if (
    params.abattoirContact === '1' &&
    !abattoirChoisi &&
    e.fournisseurs.length > 0 &&
    e.categorieDepense === CATEGORIE_DEPENSE.ANIMAUX_VIVANTS_VENTE
  ) {
    setAbattoirChoisi(true);
    const abattoir = e.fournisseurs.find(estUnAbattoir);
    if (abattoir) e.changerFournisseur(abattoir.id);
  }
  // Le contact demandé par l'adresse (l'abattoir du lot) : il est choisi d'office, une fois les contacts chargés.
  const [fournisseurChoisi, setFournisseurChoisi] = useState(false);
  if (params.fournisseur && !fournisseurChoisi && e.fournisseurs.some((f) => f.id === params.fournisseur)) {
    setFournisseurChoisi(true);
    e.changerFournisseur(params.fournisseur);
  }
  // Une réparation : le garage (réparateur) est choisi d'office quand il n'y en a qu'un parmi les contacts, sans écraser un fournisseur déjà choisi.
  const [garageChoisi, setGarageChoisi] = useState(false);
  if (
    e.categorieDepense === CATEGORIE_DEPENSE.REPARATION &&
    !garageChoisi &&
    !e.fournisseurId &&
    !params.fournisseur
  ) {
    const garages = e.fournisseurs.filter(
      (x) => categorieFournisseurDe(x.categorie).id === CATEGORIE_FOURNISSEUR.GARAGE,
    );
    if (garages.length > 0) {
      setGarageChoisi(true);
      if (garages.length === 1) e.changerFournisseur(garages[0].id);
    }
  }
  // L'atelier donné par l'adresse : il pré-remplit le choix, une fois.
  const [atelierVu, setAtelierVu] = useState(false);
  if (params.atelier && !atelierVu) {
    setAtelierVu(true);
    e.setAtelier(params.atelier);
  }
  // Les frais touristiques se cochent d'office pour un fournisseur de l'office de tourisme, d'un partenaire ou du repas, et pour un véhicule touristique ; on peut décocher.
  const { settings: reglages } = useAppSettings();
  const [precoche, setPrecoche] = useState('');
  const clePrecoche = `${e.fournisseurId}|${e.vehiculeId}`;
  if (e.type === TYPE_FACTURE.RECUE && clePrecoche !== precoche) {
    setPrecoche(clePrecoche);
    const vehicule = (reglages.exploitation?.flotte ?? []).find((v) => v.id === e.vehiculeId);
    if (
      !e.atelier &&
      precocherFraisTouristiques({ categorieFournisseur: e.fournisseurSelectionne?.categorie, vehicule })
    )
      e.setAtelier(ATELIER.AGRITOURISME);
  }
  // Le motif donné par l'adresse : il pré-remplit le champ, une fois.
  const [motifVu, setMotifVu] = useState(false);
  if (params.motif && !motifVu) {
    setMotifVu(true);
    e.setMotif(params.motif);
  }
  // Le volet demandé par l'adresse (depuis la page de l'association ou de la coopérative) : il est choisi d'office, une fois.
  const [voletVu, setVoletVu] = useState(false);
  if (params.volet && !voletVu) {
    setVoletVu(true);
    if ((Object.values(VOLET_COOPERATIVE) as string[]).includes(params.volet))
      e.setVoletCooperative(params.volet);
  }
  // Le véhicule demandé par l'adresse (depuis sa fiche) : il est choisi d'office, une fois.
  const [vehiculeVu, setVehiculeVu] = useState(false);
  if (params.vehicule && !vehiculeVu) {
    setVehiculeVu(true);
    e.setVehiculeId(params.vehicule);
    if (params.objet && (Object.values(OBJET_ASSURANCE) as string[]).includes(params.objet))
      e.setObjetAssurance(params.objet);
  }
  /** Les années proposées : celles qui ont des écritures, l'année en cours et la précédente (pour saisir ce qui a été oublié). */
  const [annees, setAnnees] = useState<number[]>([e.anneeActive]);
  useFocusEffect(
    useCallback(() => {
      toutesLesAnneesConnues().then((connues) => setAnnees([...new Set([...connues, currentYear() - 1])]));
    }, []),
  );
  /**
   * Une écriture se saisit en étapes. Une dépense en a trois : la date et la facture, le fournisseur et ce qui est acheté, le montant,
   * la TVA et le paiement. Une recette en a deux : le contact (la date, le client, la facture), puis ce qui est vendu, son montant et son paiement.
   */
  const dernierEtape = e.type === TYPE_FACTURE.RECUE ? 3 : 2;
  const [etape, setEtape] = useState(params.etape === 'vente' ? 2 : 1);
  /** La fenêtre de saisie d'un produit (vente de facture) : ouverte par « + » ou un appui sur une ligne ; d'office tant que la liste est vide. */
  const [saisieOuverte, setSaisieOuverte] = useState(false);
  const fenetreSaisie = e.listeProduits && saisieOuverte;
  // La fenêtre de saisie du produit tient sous la barre de navigation d'Android : son bas laisse la place à la barre système.
  const { bottom: barreSysteme } = useSafeAreaInsets();
  // À partir de la deuxième étape, la flèche de l'en-tête disparaît : on revient par le bouton Précédent, comme sur la maquette.
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ headerBackVisible: etape === 1 });
  }, [navigation, etape]);
  // L'adresse demande une autre étape (le didacticiel passe d'une étape de la saisie à l'autre) : l'écran la suit.
  const [etapeDemandeeVue, setEtapeDemandeeVue] = useState(params.etape);
  if (params.etape !== etapeDemandeeVue) {
    setEtapeDemandeeVue(params.etape);
    setEtape(params.etape === 'vente' ? 2 : 1);
  }
  // Une écriture enchaînée, ou un autre type d'écriture (dépense, recette), repart de la première étape.
  const [enchaineesVues, setEnchaineesVues] = useState(0);
  if (enchaineesVues !== e.enchainees) {
    setEnchaineesVues(e.enchainees);
    setEtape(1);
  }
  const [typeVu, setTypeVu] = useState(e.type);
  if (typeVu !== e.type) {
    setTypeVu(e.type);
    setEtape(1);
  }
  /** Les commandes à transformer en vente : celles qui restent à préparer ou à livrer. */
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [choixCommande, setChoixCommande] = useState(false);
  /** Les animaux de l'espèce : ceux réservés par un bon de commande se facturent avec lui. */
  const [animaux, setAnimaux] = useState<Chevre[]>([]);
  /** Le bon choisi quand il a plusieurs éléments : on choisit de tout facturer, ou une partie. */
  const [partie, setPartie] = useState<{
    commande: Commande;
    elements: ElementACommande[];
    ids: string[];
  } | null>(null);
  const ouvrirLesCommandes = async () => {
    const [archive, tous] = await Promise.all([lireArchiveCommercial(), listTousLesAnimauxDeLEspece()]);
    setAnimaux(tous);
    // Les bons ouverts qui ont encore quelque chose à facturer.
    setCommandes(
      archive.commandes.filter(
        (c) =>
          commandeOuverte(c) &&
          elementsAFacturer(
            c,
            reservesDeLaCommande(tous, c.id).map((a) => a.id),
          ).length > 0,
      ),
    );
    setChoixCommande(true);
  };
  /** Reprend un bon de commande : ses lignes et ses animaux réservés ; plusieurs éléments, on choisit ce qu'on facture maintenant. */
  const commencer = (commande: Commande, tous: Chevre[], seulementLignes?: string[]) => {
    const reserves = reservesDeLaCommande(tous, commande.id);
    const ids = reserves.map((a) => a.id);
    const tousLesElements = elementsAFacturer(commande, ids, etatCommunDesReservations(reserves));
    // Depuis les lots d'un produit : seulement les lignes de ces lots (le reste du bon reste à facturer).
    const elements = seulementLignes
      ? tousLesElements.filter((el) => el.type === 'ligne' && seulementLignes.includes(el.ligne.id))
      : tousLesElements;
    if (elements.length <= 1) e.demarrerCommande(commande, elements, ids);
    else setPartie({ commande, elements, ids });
  };
  // Ouvert avec un bon de commande : il est repris d'office.
  useEffect(() => {
    if (!params.commande) return;
    Promise.all([lireArchiveCommercial(), listTousLesAnimauxDeLEspece()]).then(([archive, tous]) => {
      // Les animaux réservés du bon se retrouvent dans cette liste : sans elle, ils ne s'affichent pas.
      setAnimaux(tous);
      const bon = archive.commandes.find((c) => c.id === params.commande);
      if (bon) commencer(bon, tous, params.lignes ? params.lignes.split(';').filter(Boolean) : undefined);
    });
    // Une seule fois, à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.commande]);
  const libelleElement = (el: ElementACommande): string => {
    if (el.type !== 'ligne') return TEXTES.comptabilite.nouvelleEcriture.animauxReserves(el.ids.length);
    // Un animal vendu au kilo (cabri) : la quantité de la ligne est un poids en kilos, pas un nombre de pièces.
    if (estLigneDeViande(el.ligne.article) && roleDeLaViande(el.ligne.article) !== undefined) {
      const pieces = el.ligne.nombre ? `${el.ligne.nombre} × ` : '';
      return `${pieces}${el.ligne.libelle} · ${el.ligne.quantite} kg`;
    }
    return `${el.ligne.quantite} × ${el.ligne.libelle}`;
  };
  /** Les n° des lots du stock, pour les afficher sur les produits du bon à saisir. */
  const [numerosLots, setNumerosLots] = useState<Record<string, string>>({});
  useEffect(() => {
    lireArchiveStock()
      .then((archive) =>
        setNumerosLots(Object.fromEntries((archive.lots ?? []).map((lot) => [lot.id, lot.numero]))),
      )
      .catch(() => undefined);
  }, []);
  /**
   * Les totaux de la facture : TTC (les prix sont TTC), la TVA de chaque produit à son taux, et le HTVA. Les produits saisis et
   * ceux du bon qui restent à saisir (à leur prix de commande).
   */
  const lignesDeLaFacture: { ttc: number; taux: number }[] = [
    ...e.produitsEnAttente.map((p) => ({ ttc: p.prix ?? 0, taux: p.tauxTva ?? 0 })),
    ...e.elementsDeLaCommande.flatMap((el) =>
      el.type === 'ligne'
        ? [
            {
              ttc: totalLigne({ quantite: el.ligne.quantite, prixUnitaire: el.ligne.prixUnitaire }),
              taux: e.tauxTvaDeLigne(el.ligne),
            },
          ]
        : [],
    ),
  ];
  const totauxDeLaFacture = (() => {
    const ttc = lignesDeLaFacture.reduce((t, l) => t + l.ttc, 0);
    const tva = lignesDeLaFacture.reduce((t, l) => t + tvaDuTtc(l.ttc, l.taux), 0);
    return { ttc, tva, htva: ttc - tva };
  })();
  /** Les lots (n°) et les animaux (boucle) choisis pour un produit du bon. */
  const detailElement = (el: ElementACommande): string => {
    if (el.type !== 'ligne') return '';
    const lots = (el.ligne.lotIds ?? []).map((id) => numerosLots[id]).filter((n): n is string => !!n);
    // Pour une viande (au kilo), les boucles ne figurent pas sur le libellé : seuls les lots (produits) y restent.
    const boucles =
      roleDeLaViande(el.ligne.article) !== undefined
        ? []
        : (el.ligne.animalIds ?? []).map(
            (id) => animaux.find((a) => a.id === id)?.numeroBoucle?.trim() || 'sans boucle',
          );
    return [...lots, ...boucles].join(' · ');
  };
  // L'activité de l'écriture est l'animal de la capsule du haut : la page n'a plus son propre choix.

  /** La date de l'écriture : en tête de la première section (l'identification), pour un débit comme pour un crédit. */
  const champDate = (
    <DateField
      label={TEXTES.commun.general.date}
      required
      value={e.date}
      onChange={e.setDate}
      anneeImposee={e.anneeImposee}
      jourMoisAnnee
    />
  );
  /** La première étape : le type (débit ou crédit) en pastilles, puis la date ; c'est comme sur la maquette. */
  const ouvertureDeLaSaisie = (
    <>
      <ChoixPastilles options={OPTIONS_TYPE} value={e.type} onChange={e.setType} />
      {champDate}
    </>
  );

  return (
    <AccentColorProvider color={colors.primary} softColor={colors.badgeBg}>
      <Screen margeBasse={12}>
        <LigneFiltres>
          <YearPicker
            annees={annees}
            value={e.anneeActive}
            onChange={e.setAnneeActive}
            tout={e.toutesAnnees}
            onChoisirTout={e.choisirToutesAnnees}
          />
        </LigneFiltres>

        <BarreEtapes etape={etape} total={dernierEtape} />
        {e.type === TYPE_FACTURE.RECUE ? (
          etape === 1 ? (
            <SectionDepenseDate e={e} date={ouvertureDeLaSaisie} />
          ) : etape === 2 ? (
            <>
              <SectionDepenseContact e={e} />
              <SectionDepenseDetail e={e} />
            </>
          ) : (
            <SectionDepenseMontant e={e} />
          )
        ) : etape === 1 ? (
          <>
            <SectionRecetteContact e={e} date={ouvertureDeLaSaisie} onCommande={ouvrirLesCommandes} />
            {e.commande ? (
              <Text style={commonStyles.note}>
                {TEXTES.comptabilite.nouvelleEcriture.commandeEnCours(
                  e.commande.numero,
                  e.elementsDeLaCommande.length,
                )}
              </Text>
            ) : null}
          </>
        ) : e.listeProduits ? (
          <>
            <ResumeEcriture e={e} />
            {/* La liste des produits de la facture : « + » en saisit un, un appui sur une ligne le modifie. */}
            <Card style={commonStyles.gap6}>
              <View style={commonStyles.rowBetweenTight}>
                <Text style={commonStyles.cardTitle}>
                  {TEXTES.comptabilite.nouvelleEcriture.produitsFacture}
                </Text>
                <Pressable
                  onPress={() => setSaisieOuverte(true)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={TEXTES.comptabilite.nouvelleEcriture.ajouterProduit}
                >
                  <Ionicons name="add-circle" size={30} color={colors.primary} />
                </Pressable>
              </View>
              {e.produitsEnAttente.map((p, i) => (
                // Pas de bouton dans un bouton (le web l'interdit) : la ligne se modifie par son libellé, la corbeille la retire.
                <View key={i} style={commonStyles.rowBetweenTight}>
                  <Pressable
                    onPress={() => {
                      e.modifierProduit(i);
                      setSaisieOuverte(true);
                    }}
                    accessibilityRole="button"
                    style={{ flex: 1 }}
                  >
                    <View style={commonStyles.rowBetweenTight}>
                      <Text style={commonStyles.line}>{p.libelle}</Text>
                      <Text
                        style={commonStyles.valueText}
                      >{`${p.quantite} - ${formatMontant(p.prix ?? 0)} TTC`}</Text>
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => e.supprimerProduit(i)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={TEXTES.comptabilite.nouvelleEcriture.retirerProduit}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                </View>
              ))}
              {/* Les éléments du bon pas encore saisis : un appui ouvre la fenêtre de ce produit. */}
              {e.elementsDeLaCommande.map((el, i) => (
                <Pressable
                  key={`bon-${i}`}
                  onPress={() => {
                    e.choisirAFaire(i);
                    setSaisieOuverte(true);
                  }}
                  accessibilityRole="button"
                >
                  <View style={commonStyles.rowBetweenTight}>
                    <Text style={commonStyles.line}>
                      {detailElement(el)
                        ? `${libelleElement(el)} · ${detailElement(el)}`
                        : libelleElement(el)}
                    </Text>
                    {el.type === 'ligne' ? (
                      // Le prix de la ligne de commande : quantité (pièces, ou kilos pour un animal) - total TTC.
                      <Text style={commonStyles.valueText}>
                        {`${el.ligne.quantite} - ${formatMontant(
                          totalLigne({ quantite: el.ligne.quantite, prixUnitaire: el.ligne.prixUnitaire }),
                        )} TTC`}
                      </Text>
                    ) : (
                      <Text style={commonStyles.note}>{TEXTES.comptabilite.nouvelleEcriture.aSaisir}</Text>
                    )}
                  </View>
                </Pressable>
              ))}
              {/* Le total de la facture : les produits saisis, et ceux du bon qui restent à saisir (à leur prix de commande). */}
              <View style={commonStyles.separateur} />
              <View style={commonStyles.rowBetweenTight}>
                <Text style={commonStyles.muted}>{TEXTES.comptabilite.nouvelleEcriture.totalHtva}</Text>
                <Text style={commonStyles.muted}>{formatMontant(totauxDeLaFacture.htva)}</Text>
              </View>
              <View style={commonStyles.rowBetweenTight}>
                <Text style={commonStyles.muted}>{TEXTES.comptabilite.nouvelleEcriture.tva}</Text>
                <Text style={commonStyles.muted}>{formatMontant(totauxDeLaFacture.tva)}</Text>
              </View>
              <View style={commonStyles.rowBetweenTight}>
                <Text style={commonStyles.cardTitle}>
                  {TEXTES.comptabilite.nouvelleEcriture.totalFacture}
                </Text>
                <Text style={commonStyles.cardTitle}>{formatMontant(totauxDeLaFacture.ttc)}</Text>
              </View>
              {/* Encaissé ou à encaisser : un seul choix pour toute la facture, appliqué à tous ses produits. */}
              {pasEncaisseeAffichee(
                e.clientSelectionne ? categorieClientDe(e.clientSelectionne.categorie) : undefined,
              ) ? (
                <ChampPaiement
                  libellePayee="Encaissé"
                  libelleAttente="À encaisser"
                  enAttente={e.enAttente}
                  onEnAttente={(attente) => {
                    e.setEnAttente(attente);
                    if (attente && !e.echeance) e.setEcheance(ajouterMois(todayISO(), 1));
                  }}
                  echeance={e.echeance}
                  onEcheance={e.setEcheance}
                />
              ) : null}
              <Text style={commonStyles.note}>
                {e.produitsEnAttente.length > 0
                  ? TEXTES.comptabilite.nouvelleEcriture.produitsAideSuite
                  : TEXTES.comptabilite.nouvelleEcriture.produitsAidePremier}
              </Text>
            </Card>
            {/* La saisie du produit, dans sa fenêtre : « Valider » le range dans la liste. */}
            <Modal
              visible={fenetreSaisie}
              animationType="slide"
              onRequestClose={() => setSaisieOuverte(false)}
            >
              <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 16 + barreSysteme }}>
                <SectionRecetteVente e={e} />
                <View style={commonStyles.row}>
                  <Button
                    style={commonStyles.flex1}
                    variant="secondary"
                    label={TEXTES.commun.general.annuler}
                    onPress={() => {
                      if (e.enEdition) e.annulerSaisie();
                      setSaisieOuverte(false);
                    }}
                  />
                  <Button
                    style={commonStyles.flex1}
                    label={TEXTES.comptabilite.nouvelleEcriture.valider}
                    loading={e.enregistrement}
                    onPress={async () => {
                      if (await e.ajouterProduit()) setSaisieOuverte(false);
                    }}
                  />
                </View>
              </ScrollView>
              <InfoModal
                visible={!!e.erreur}
                title={e.erreur?.titre ?? ''}
                message={e.erreur?.message}
                onClose={() => e.setErreur(null)}
              />
            </Modal>
          </>
        ) : (
          <>
            <ResumeEcriture e={e} />
            <SectionRecetteVente e={e} />
          </>
        )}

        {e.enchainees > 0 ? (
          <Text style={commonStyles.note}>
            {TEXTES.comptabilite.nouvelleEcriture.enchainees(e.enchainees)}
          </Text>
        ) : null}
        {etape < dernierEtape ? (
          // Une étape qu'il reste à passer : annuler (la première), ou revenir, puis aller à la suite.
          <View style={commonStyles.row}>
            <Button
              style={commonStyles.flex1}
              variant="secondary"
              label={
                etape === 1 ? TEXTES.commun.general.annuler : TEXTES.comptabilite.nouvelleEcriture.precedent
              }
              onPress={etape === 1 ? e.annuler : () => setEtape(etape - 1)}
            />
            <Button
              style={commonStyles.flex1}
              label={TEXTES.comptabilite.nouvelleEcriture.suivant}
              onPress={() => {
                // Le circuit de vente d'une vente de production est obligatoire : on ne passe pas à la suite sans lui.
                if (e.estProductionVente && !e.circuit) {
                  e.setErreur({ titre: TEXTES.comptabilite.nouvelleEcriture.circuitRequis });
                  return;
                }
                setEtape(etape + 1);
              }}
            />
          </View>
        ) : (
          <>
            {/* « Enregistrer » enregistre toute la facture (ses produits de la liste) d'un coup. */}
            <Button
              label={TEXTES.commun.general.enregistrer}
              onPress={() => e.enregistrer()}
              loading={e.enregistrement}
            />
            {/* Un départ verrouillé concerne ses seuls animaux : on n'en enchaîne pas une autre écriture. */}
            {e.departVerrouille || e.listeProduits ? null : (
              <Button
                variant="secondary"
                label={TEXTES.comptabilite.nouvelleEcriture.enregistrerEtAjouter}
                onPress={() => e.enregistrer(true)}
                loading={e.enregistrement}
              />
            )}
            <Button
              variant="secondary"
              label={TEXTES.comptabilite.nouvelleEcriture.precedent}
              onPress={() => setEtape(etape - 1)}
            />
          </>
        )}
      </Screen>

      <SelectModal<string>
        visible={choixCommande}
        titre={TEXTES.comptabilite.nouvelleEcriture.choisirCommande}
        value={e.commande?.id ?? ''}
        options={commandes.map((c) => ({
          value: c.id,
          label: `${c.numero} · ${c.client} · ${formatMontant(totalCommande(c))}`,
        }))}
        onSelect={(id) => {
          const choisie = commandes.find((c) => c.id === id);
          setChoixCommande(false);
          if (!choisie) return;
          // Un seul élément : on le reprend ; sinon on choisit de tout facturer ou seulement une partie du bon.
          commencer(choisie, animaux);
        }}
        onClose={() => setChoixCommande(false)}
      />
      <SelectModalMultiple<string>
        key={partie ? partie.commande.id : 'aucun'}
        visible={!!partie}
        titre={TEXTES.comptabilite.nouvelleEcriture.queFacturer}
        options={(partie?.elements ?? []).map((el, i) => ({ value: String(i), label: libelleElement(el) }))}
        initiales={(partie?.elements ?? []).map((_, i) => String(i))}
        libelleValider={TEXTES.comptabilite.nouvelleEcriture.facturerLaSelection}
        onValider={(valeurs) => {
          if (partie) {
            const choisis = valeurs
              .map(Number)
              .sort((a, b) => a - b)
              .map((i) => partie.elements[i]);
            if (choisis.length > 0) e.demarrerCommande(partie.commande, choisis, partie.ids);
          }
          setPartie(null);
        }}
        onClose={() => setPartie(null)}
      />
      <InfoModal
        visible={!!e.erreur && !fenetreSaisie}
        title={e.erreur?.titre ?? ''}
        message={e.erreur?.message}
        onClose={() => e.setErreur(null)}
      />
      <ConfirmModal
        visible={e.sortie.enAttente}
        title={TEXTES.commun.sortieSansEnregistrer.titre}
        message={TEXTES.commun.sortieSansEnregistrer.message}
        confirmLabel={TEXTES.commun.sortieSansEnregistrer.quitter}
        onCancel={e.sortie.rester}
        onConfirm={e.sortie.quitter}
      />
    </AccentColorProvider>
  );
}
