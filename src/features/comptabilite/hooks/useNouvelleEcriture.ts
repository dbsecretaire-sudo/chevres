import { useEffect, useRef, useState } from 'react';
import { useRetour } from '@/shared/navigation/origineRetour';
import { useConfirmerSortie } from '@/shared/hooks/useConfirmerSortie';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { Commande, LigneCommande } from '@/features/commercial/types';
import type { Chevre } from '@/features/cheptel/types';
import type { ArchiveStock } from '@/features/stock/types';
import { enregistrerCommande } from '@/features/commercial/repository';
import {
  elementsAFacturer,
  estLigneDeViande,
  totalLigne,
  type ElementACommande,
} from '@/features/commercial/services/commandes';
import { STATUT_COMMANDE } from '@/shared/constants/commercial';
import { lireArchiveStock } from '@/features/stock/repository';
import { roleDeLaLigneDeLaVente, roleDeLaViande } from '@/features/stock/services/stock';
import { erreurAchatBoucles } from '@/features/stock/services/boucles';
import { listTousLesAnimauxDeLEspece } from '@/features/cheptel/repository/chevres';
import {
  PREFIXE_CATEGORIE_AJOUTEE,
  categoriesAjoutees,
} from '@/features/comptabilite/utils/categoriesRecetteInventaire';
import { LABEL_GROUPE_RECETTE } from '@/shared/textes/libelles';
import { tauxImpositionDeLAide, tauxTvaDeLaVente } from '@/shared/dictionnaire/tauxParProduit';
import { categorieDepenseAutorisee, estChambreAgriculture } from '@/features/fournisseurs/services/categorie';
import { CATEGORIE_FOURNISSEUR } from '@/shared/constants/fournisseurs';
import {
  categorieFournisseurDe,
  depensesDeLaCategorie,
  pasPayeeAffichee,
  offertAffiche,
  sansFactureAffichee,
} from '@/shared/dictionnaire/categoriesFournisseur';
import { categorieClientDe, pasEncaisseeAffichee } from '@/shared/dictionnaire/categoriesClient';
import { categoriesDepenseDuMode } from '@/features/comptabilite/utils/categories';
import {
  groupeRecetteAutorise,
  numeroFactureLibre as numeroFactureLibreDuClient,
  reajustementPossible as reajustementPossibleDuClient,
  prixLibre as prixLibreDuClient,
  fraisAbattoirFacturesAuClient,
  fraisAbattoirMemeOfferts,
  estClientAbattoir,
  venteDeclareeParDefaut,
} from '@/features/clients/services/categorie';
import { construireEcriture, type ErreurSaisie } from '@/features/comptabilite/forms/construireEcriture';
import { lierLaFactureAuLot, poserLePoidsDuLot } from '@/features/lots-animaux/services/departDAnimaux';
import { useLignesDepense } from '@/features/comptabilite/hooks/nouvelleEcriture/useLignesDepense';
import { useDonneesDeReference } from '@/features/comptabilite/hooks/nouvelleEcriture/useDonneesDeReference';
import {
  controlerAvantEnregistrement,
  enregistrerLaDepense,
  enregistrerLaVente,
  sortirLesAnimauxDeLaVente,
} from '@/features/comptabilite/hooks/nouvelleEcriture/enregistrement';
import { getVente } from '@/features/comptabilite/repository/ventes';
import { detailDesAnimaux } from '@/features/comptabilite/forms/detailDesAnimaux';
import { optionsDesComptes } from '@/features/comptabilite/utils/optionsComptes';
import { libelleCategorieVente } from '@/features/comptabilite/utils/ventes';
import { generateId } from '@/shared/utils/id';
import { TEXTES } from '@/shared/textes';
import type {
  ActiviteComptable,
  CategorieDepense,
  CategorieRecette,
  TypeAide,
  TypeFacture,
  TypeFromage,
  UniteVente,
} from '@/features/comptabilite/types';
import { useAnneeImposee } from '@/features/settings/hooks/useAnneeImposee';
import { estDateISO, memeJourDansLAnnee, todayISO } from '@/shared/utils/dates';
import { typesAlimentEspece } from '@/features/comptabilite/utils/alimentation';
import {
  categoriesGroupe,
  categoriesRecetteActivite,
  estCategorieVente,
  groupeAccepteSansFacture,
  groupeRecette,
  groupesRecetteActivite,
  type GroupeRecette,
  premiereCategorieRecette,
} from '@/features/comptabilite/utils/recettes';
import { ACTIVITE_COMMUNE } from '@/shared/constants/etablissements';
import { especeCourante } from '@/shared/dictionnaire/animaux';
import { parseDecimal, totalMontants } from '@/shared/utils/nombres';
import {
  CATEGORIE_DEPENSE,
  CATEGORIE_RECETTE,
  GROUPE_RECETTE,
  CATEGORIE_VENTE,
  POURCENTAGE_MIN,
  TAUX_TVA_ACHAT_DEFAUT,
  TAUX_TVA_CARBURANT,
  TYPE_AIDE,
  TYPE_ALIMENT,
  TYPE_FACTURE,
  TYPE_FROMAGE,
  UNITE_VENTE,
  VOLET_COOPERATIVE,
} from '@/shared/constants/comptabilite';
import { GENRE_ARTICLE } from '@/shared/constants/stock';
import { COMPTE_PAR_DEPENSE, COMPTE_PAR_RECETTE } from '@/shared/constants/planComptable';

/** Taux de TVA proposé pour une recette (celui de la vente de production, 0 pour une aide ou autre). */
/** Le volet « aucun » : l'utilisateur a choisi de ne pas préciser de volet, même quand le contact n'en a qu'un. */
const VOLET_AUCUN = 'aucun';

const tauxTvaParDefaut = (categorie: CategorieRecette): number =>
  estCategorieVente(categorie) ? tauxTvaDeLaVente(categorie) : 0;

/** Le taux de TVA d'un produit de commande : celui de sa catégorie de vente (viande, savon, fromage, charcuterie). */
const tauxTvaDeLigne = (ligne: LigneCommande): number => {
  const categorie =
    roleDeLaViande(ligne.article) !== undefined
      ? CATEGORIE_RECETTE.VIANDE
      : ligne.article.startsWith(`${GENRE_ARTICLE.SAVON}:`)
        ? CATEGORIE_RECETTE.SAVONS
        : ligne.article.startsWith(`${GENRE_ARTICLE.FROMAGE}:`)
          ? CATEGORIE_RECETTE.FROMAGE
          : CATEGORIE_RECETTE.BOUCHERIE_CHARCUTERIE;
  return tauxTvaParDefaut(categorie);
};

/** Une vente de la facture saisie mais pas encore enregistrée (un produit de la liste). */
type VenteSaisie = Parameters<typeof enregistrerLaVente>[0];
/** Une facture de prestations (ou d'autre recette) avant son enregistrement. */
type FactureSaisie = Parameters<typeof enregistrerLaDepense>[0];
interface ProduitEnAttente {
  /** Une vente (un produit identifié), ou une ligne de prestation (une facture à plusieurs lignes). */
  vente?: VenteSaisie;
  facture?: FactureSaisie;
  libelle: string;
  /** L'élément du bon de commande que ce produit règle (un bon de commande seulement). */
  element?: ElementACommande;
}
/** Une clé stable pour un élément de bon de commande (une ligne, ou un groupe d'animaux). */
const cleElement = (el: ElementACommande): string =>
  el.type === 'ligne' ? `ligne:${el.ligne.id}` : `animaux:${el.ids.join(';')}`;
/** Le nom d'un produit de la facture, tel qu'il s'affiche dans la liste. */
const libelleDuProduit = (v: VenteSaisie): string =>
  [libelleCategorieVente(v), v.precision].filter(Boolean).join(' · ');

/** État, valeurs calculées et actions du formulaire « Nouvelle écriture » (débit/crédit). */
export function useNouvelleEcriture(
  typeInitial?: TypeFacture,
  categorieInitiale?: CategorieRecette,
  /** Le jour d'abattage d'ouverture (depuis Production › Viande) : les animaux abattus ce jour-là sont proposés d'office. */
  abattoirInitial?: string,
  /** Ouvert pour un client qui ne veut pas de facture (depuis Production › Viande, pour les petits sans boucle). */
  sansFactureInitial?: boolean,
  /** Le client d'ouverture (depuis la réservation d'un animal) et les animaux à vendre. */
  clientInitial?: string,
  animauxInitiaux?: string[],
  /** Des lots à vendre (depuis la liste des lots d'un fromage ou d'une charcuterie) : leurs identifiants, le produit (« fromage:frais ») et son nom. */
  departLots?: { fromages: string[]; produit?: string; libelle?: string },
  /** L'état des animaux (depuis leur réservation) : « vivants » ou « morts ». */
  etatInitial?: string,
  /** Le lot d'abattoir à facturer (depuis son assistant, ou le choix d'un lot) : ses animaux sont déjà sortis ; sa facture se lie à lui. */
  lotInitial?: string,
  /** Une vente d'animaux vivants d'un départ (depuis la liste des ventes ou l'assistant du lot) : animaux, nombre et catégorie sont verrouillés. */
  departVivant?: boolean,
  /** Le numéro de facture d'une vente ajoutée à une facture existante (depuis la fiche de la facture) : les produits d'une même facture le partagent. */
  numeroInitial?: string,
  /** Le document de la facture à laquelle on ajoute ce produit (une facture sans numéro, regroupée par son document). */
  groupeInitial?: string,
) {
  /** Les animaux et la catégorie viennent du départ : on ne les change pas dans l'écriture. */
  const departVerrouille = !!departVivant && !!animauxInitiaux?.length;
  // Revenir d'où l'on vient : la page d'un lieu qui a ouvert l'écriture, sinon l'écran d'avant.
  const retour = useRetour();
  const { settings, setAnneeActive, choisirToutesAnnees, patchSettings } = useAppSettings();
  const { anneeImposee, dateDuJour } = useAnneeImposee();
  /** Le client souhaite que la vente soit déclarée (avec facture) : coché d'office. */
  const [avecFacture, setAvecFacture] = useState(!sansFactureInitial);
  /** Le numéro de la facture de la vente (obligatoire quand elle est déclarée). */
  const [numeroFacture, setNumeroFacture] = useState(numeroInitial ?? '');
  /** Le document qui regroupe les produits de la facture (sans numéro de facture). */
  const [groupeFacture] = useState<string | undefined>(groupeInitial);
  /** Le récolteur coche « Réajustement » : décoché d'office. */
  const [reajustementCoche, setReajustement] = useState(false);
  /** Une vente offerte au client : prix à 0 €. */
  const [offertCoche, setOffert] = useState(false);
  /** Vente offerte : le bouton « Cadeau » des animaux (d'office : actif). */
  const [cadeauProduit, setCadeauProduit] = useState(true);
  /** Vente offerte : le bouton « Cadeau » des frais d'abattoir ; non touché, il suit la catégorie du client. */
  const [cadeauFraisChoisi, setCadeauFrais] = useState<boolean | undefined>(undefined);
  /** La commande que l'on transforme en ventes (une vente par ligne) : chaque enregistrement prend la ligne suivante. */
  const [commande, setCommande] = useState<Commande | null>(null);
  /** Ce qu'on passe en vente maintenant (le premier est celui à l'écran) et les animaux réservés de la commande pas encore vendus. */
  const [fileDeLaCommande, setFileDeLaCommande] = useState<ElementACommande[]>([]);
  const [animauxDuBon, setAnimauxDuBon] = useState<string[]>([]);
  /** La nature de la recette pour l'URSSAF (vide : selon la catégorie). */
  const [natureUrssaf, setNatureUrssaf] = useState('');
  /** Le paiement n'a pas encore eu lieu : sa date prévue (la trésorerie la compte à cette date). */
  const [enAttente, setEnAttente] = useState(false);
  /** Une dépense qui n'a pas été facturée (pas de TVA à déduire). */
  const [sansFacture, setSansFacture] = useState(false);
  /** Une dépense offerte par le fournisseur (un cadeau) : la case cochée. */
  const [offertDepenseCoche, setOffertDepense] = useState(false);
  /** Dépense offerte sans détail par ligne : le bouton « Cadeau » du montant (d'office : actif). */
  const [cadeauMontantDepense, setCadeauMontantDepense] = useState(true);
  const [echeance, setEcheance] = useState('');
  /** Le circuit de vente d'une vente (vide : non précisé). */
  const [circuit, setCircuit] = useState('');
  /** L'atelier d'une charge (vide : commune, répartie entre les ateliers). */
  const [atelier, setAtelier] = useState('');
  /** Le véhicule de la flotte d'une réparation ou d'une assurance (vide : aucun). */
  const [vehiculeId, setVehiculeId] = useState('');
  /** Ce qu'une assurance couvre (vide : non précisé). */
  const [objetAssurance, setObjetAssurance] = useState('');
  /** Le motif d'une réparation ou de l'indemnité d'une assurance. */
  const [motif, setMotif] = useState('');
  /** Le volet d'une association ou d'une coopérative agricole (vide : non précisé). */
  const [voletChoisi, setVoletChoisi] = useState('');
  /** L'élément de l'agritourisme d'une charge de l'atelier Agritourisme (vide : toutes les visites). */
  const [elementAgri, setElementAgri] = useState('');
  const activiteInitiale: ActiviteComptable = especeCourante();

  const [type, setType] = useState<TypeFacture>(
    typeInitial === TYPE_FACTURE.EMISE ? TYPE_FACTURE.EMISE : TYPE_FACTURE.RECUE,
  );
  // Activité : l'espèce courante par défaut (visible seulement si l'établissement en élève plusieurs).
  const [activite, setActivite] = useState<ActiviteComptable>(activiteInitiale);
  const [date, setDate] = useState(dateDuJour);
  // Une autre année active (choisie ici) : la date passe dans cette année ; avec « Tout », elle reste libre.
  const [anneeVue, setAnneeVue] = useState(anneeImposee);
  if (anneeVue !== anneeImposee) {
    setAnneeVue(anneeImposee);
    if (anneeImposee !== undefined) setDate(memeJourDansLAnnee(date, anneeImposee));
  }
  const [tiers, setTiers] = useState('');
  const [description, setDescription] = useState('');
  const [montant, setMontant] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);
  /** Le nombre d'écritures enregistrées avec « en ajouter une autre » depuis l'ouverture de l'écran. */
  const [enchainees, setEnchainees] = useState(0);
  /** Les produits de la facture déjà saisis (« + ») : ils s'enregistrent tous ensemble au « Enregistrer », sur la même facture. */
  const [produitsEnAttente, setProduitsEnAttente] = useState<ProduitEnAttente[]>([]);
  /** Le produit de la liste rouvert pour être modifié : il reprend sa place à « Valider », ou à « Annuler ». */
  const [produitEnEdition, setProduitEnEdition] = useState<{
    index: number;
    produit: ProduitEnAttente;
  } | null>(null);
  /** L'ordre des éléments du bon à l'ouverture, et l'élément affiché dans la saisie (sinon, le premier de ceux qui restent). */
  const [ordreDuBon, setOrdreDuBon] = useState<string[]>([]);
  const [enCoursCle, setEnCoursCle] = useState<string | null>(null);
  /** Un bon de commande : ses produits s'ajoutent à la facture d'eux-mêmes, un à un (comme « + »). */
  const [autoEnCours, setAutoEnCours] = useState(false);
  const [etapeAuto, setEtapeAuto] = useState(0);
  const dernierTraiteAuto = useRef(-1);
  /** Vrai quand le dernier « + » (ou « Valider ») a bien rangé le produit dans la liste. */
  const derniereAjoutReussie = useRef(false);
  const [erreur, setErreur] = useState<ErreurSaisie | null>(null);

  // Débit (facture reçue)
  const [categorieDepense, setCategorieDepense] = useState<CategorieDepense>(CATEGORIE_DEPENSE.ALIMENTATION);
  // Les lignes saisies d'une dépense (aliments, carburant, fournitures, Chambre, vétérinaire, animaux achetés ou envoyés).
  const {
    lignesAlimentation,
    setLignesAlimentation,
    lignesCarburant,
    setLignesCarburant,
    animauxAchetes,
    setAnimauxAchetes,
    animauxEnvoyes,
    setAnimauxEnvoyes,
    lotId,
    setLotId,
    lignesProduction,
    setLignesProduction,
    lignesChambre,
    setLignesChambre,
    lignesVeterinaire,
    setLignesVeterinaire,
    reinitialiserLesLignes,
  } = useLignesDepense();
  // Ouvert avec un lot d'abattoir (depuis son assistant) : il est choisi d'office, une seule fois.
  const [lotVu, setLotVu] = useState<string | undefined>(undefined);
  if (lotInitial !== lotVu) {
    setLotVu(lotInitial);
    if (lotInitial) setLotId(lotInitial);
  }
  /** Le départ choisi (un bon de livraison ou une vente d'animaux vivants), et vrai quand son document de circulation manque (il se dépose avant toute écriture). */
  const lotChoisi = [
    ...(settings.exploitation?.lots ?? []),
    ...(settings.exploitation?.ventesVivants ?? []),
  ].find((l) => l.id === lotId);
  const lotSansDocument = !!lotChoisi && !lotChoisi.documentCirculation;
  const [tauxTvaAchat, setTauxTvaAchat] = useState(String(TAUX_TVA_ACHAT_DEFAUT));
  const [compteDepenseAutre, setCompteDepenseAutre] = useState(
    COMPTE_PAR_DEPENSE[CATEGORIE_DEPENSE.AUTRE].numero,
  );
  /** Le nom de la catégorie de dépense ajoutée par l'utilisateur, quand c'est elle qui est choisie. */
  const [categoriePerso, setCategoriePerso] = useState('');
  // Ce qui se lit à chaque ouverture : fournisseurs, clients, comptes, listes de l'inventaire.
  const { fournisseurs, clients, comptes, comptesInventaire, versionGroupes } = useDonneesDeReference();
  const [fournisseurId, setFournisseurId] = useState('');
  /** Achat de production : l'article du stock acheté et sa quantité. */
  const [stockArticle, setStockArticle] = useState('');
  const [stockQuantite, setStockQuantite] = useState<number | undefined>();
  /** Un achat de boucles : le numéro de la première. */
  const [bouclesDebut, setBouclesDebut] = useState('');
  /** Une dépense vétérinaire : le motif de la visite, et son inscription dans les visites vétérinaires. */
  const [motifVisite, setMotifVisite] = useState('');
  const [ajouterVisite, setAjouterVisite] = useState(true);

  // Crédit (facture émise ou vente de production)
  // Première recette de l'espèce courante : le lait pour les chèvres, la charcuterie pour les cochons…
  // Une recette peut s'ouvrir sur sa catégorie (les œufs vendus depuis la Production, par exemple).
  const [categorieRecette, setCategorieRecette] = useState<CategorieRecette>(
    categorieInitiale ?? premiereCategorieRecette(activiteInitiale),
  );
  const codeFromageDepart = departLots?.produit?.startsWith('fromage:')
    ? departLots.produit.split(':')[1]
    : undefined;
  const fromageConnu =
    !!codeFromageDepart && (Object.values(TYPE_FROMAGE) as string[]).includes(codeFromageDepart);
  const [typeFromage, setTypeFromage] = useState<TypeFromage>(
    fromageConnu
      ? (codeFromageDepart as TypeFromage)
      : codeFromageDepart
        ? TYPE_FROMAGE.AUTRE
        : TYPE_FROMAGE.FRAIS,
  );
  const [typeFromageLibre, setTypeFromageLibre] = useState(
    codeFromageDepart && !fromageConnu ? (departLots?.libelle ?? '') : '',
  );
  const [quantite, setQuantite] = useState(departVerrouille ? String(animauxInitiaux?.length ?? 1) : '');
  const [unite, setUnite] = useState<UniteVente>(UNITE_VENTE.PIECE);
  const [poidsKg, setPoidsKg] = useState('');
  const [jeune, setJeune] = useState<boolean | undefined>();
  /** L'état des animaux d'une vente de viande à la remise : « vivants », « morts », ou vide (vivants à l'abattoir). */
  const [etatAnimaux, setEtatAnimaux] = useState(etatInitial ?? '');
  /** Les fiches des animaux sur pied ou vivants vendus (vide : aucun choisi). */
  const [animaux, setAnimaux] = useState<string[]>(animauxInitiaux ?? []);
  /** Les lots des fromages vendus (vide : aucun choisi, ou un fromage sans lot). */
  const [fromages, setFromages] = useState<string[]>(departLots?.fromages ?? []);
  /** Une vente de viande avec des animaux : leur date d'abattoir (vide : la date de la vente). */
  const [dateAbattoir, setDateAbattoir] = useState(abattoirInitial ?? '');
  /** Une vente de viande : les frais d'abattoir refacturés au client (texte saisi) et leur taux de TVA (vide : celui de la vente). */
  const [fraisAbattoir, setFraisAbattoir] = useState('');
  const [tauxTvaFrais, setTauxTvaFrais] = useState('');
  const [precision, setPrecision] = useState(
    departLots?.produit?.startsWith('viande:') ? (departLots.libelle ?? '') : '',
  );
  /** Un prix personnalisé (exceptionnel) pour les produits de cette facture : l'option reste cochée d'une ligne à l'autre, le prix se saisit pour chaque produit. */
  const [prixPersonnalise, setPrixPersonnalise] = useState(false);
  /** Des animaux vivants vendus au poids vif (réforme) : le prix au kilo se saisit ; sinon, à la tête. */
  const [venduAuPoids, setVenduAuPoids] = useState(false);
  const [prixPerso, setPrixPerso] = useState<{ cle: string; valeur: string }>({ cle: '', valeur: '' });
  /** Le prix de la ligne de commande reprise (au kilo pour un animal) : il s'impose d'office, en prix personnalisé. */
  const [prixDeCommande, setPrixDeCommande] = useState('');
  /** Le produit auquel le prix saisi appartient : un autre produit repart du prix de l'inventaire. */
  const clePrix = [categorieRecette, precision, typeFromage].join('|');
  const prixUnitaireSaisi = prixPerso.cle === clePrix ? prixPerso.valeur : prixDeCommande;
  const setPrixUnitaireSaisi = (valeur: string) => setPrixPerso({ cle: clePrix, valeur });
  const [typeAide, setTypeAide] = useState<TypeAide>(TYPE_AIDE.PAIEMENT_BASE);
  const [typeAideLibre, setTypeAideLibre] = useState('');
  const [tauxImpositionLibre, setTauxImpositionLibre] = useState(
    String(tauxImpositionDeLAide(TYPE_AIDE.PAIEMENT_BASE)),
  );
  const [compteRecetteAutre, setCompteRecetteAutre] = useState(
    COMPTE_PAR_RECETTE[CATEGORIE_RECETTE.AUTRE].numero,
  );
  const [tauxTvaVente, setTauxTvaVente] = useState(
    String(tauxTvaParDefaut(categorieInitiale ?? premiereCategorieRecette(especeCourante()))),
  );
  const [clientId, setClientId] = useState(clientInitial ?? '');

  // --- Valeurs calculées ---
  const clientSelectionne = clients.find((c) => c.id === clientId);
  /** Le client d'ouverture (un départ, une réservation) : son circuit privilégié se prend d'office, une fois le client lu (sans l'écraser). */
  const [circuitClientVu, setCircuitClientVu] = useState<string | undefined>(undefined);
  if (clientSelectionne && circuitClientVu !== clientSelectionne.id) {
    setCircuitClientVu(clientSelectionne.id);
    if (clientSelectionne.circuit && !circuit) setCircuit(clientSelectionne.circuit);
  }
  /** Le prix d'un récolteur est libre (saisi) ; son numéro de facture peut avoir des lettres, celui des autres seulement des chiffres. */
  const prixLibre = prixLibreDuClient(clientSelectionne);
  /** Les frais d'abattoir se facturent à ce client (sa catégorie : réglage, sinon oui sauf à prix libre). */
  const fraisAbattoirAffiches = fraisAbattoirFacturesAuClient(clientSelectionne);
  const cadeauFrais = cadeauFraisChoisi ?? !fraisAbattoirMemeOfferts(clientSelectionne);
  const numeroFactureLibre = numeroFactureLibreDuClient(clientSelectionne);
  /** « Réajustement » : une vente de lait déclarée d'un récolteur ; coché, elle n'a ni litrage ni numéro de facture. */
  const reajustementPossible = reajustementPossibleDuClient(clientSelectionne, categorieRecette, avecFacture);
  const reajustement = reajustementPossible && reajustementCoche;
  /** Choisit le client, et règle d'office « le client souhaite déclarer la vente » selon sa catégorie. */
  const choisirClient = (id: string) => {
    setClientId(id);
    const client = clients.find((c) => c.id === id);
    // La catégorie du client règle les recettes possibles : une recette qu'elle ne propose pas laisse la place à la première qui l'est.
    if (
      type === TYPE_FACTURE.EMISE &&
      !categorieAjoutee &&
      !groupeRecetteAutorise(client, groupeRecette(categorieRecette, activite))
    ) {
      const permis = groupesRecetteActivite(activite).find((g) => groupeRecetteAutorise(client, g));
      if (permis) changerCategorieRecette(categoriesGroupe(permis, activite)[0]);
    }
    const clientChoisi = clients.find((c) => c.id === id);
    // Le circuit de vente privilégié du contact se prérempli (on peut le changer pour cette vente).
    if (clientChoisi?.circuit) setCircuit(clientChoisi.circuit);
    // Une case que la catégorie du client n'affiche pas ne reste pas cochée.
    if (clientChoisi && !pasEncaisseeAffichee(categorieClientDe(clientChoisi.categorie))) setEnAttente(false);
    const declaree = venteDeclareeParDefaut(clients.find((c) => c.id === id));
    if (declaree !== avecFacture) {
      setAvecFacture(declaree);
      // Avec facture, les animaux ont une boucle ; sans, ils n'en ont pas : ceux déjà choisis ne conviennent plus (sauf ceux d'un départ verrouillé).
      if (!departVerrouille) setAnimaux([]);
    }
  };
  const estProductionVente = type === TYPE_FACTURE.EMISE && estCategorieVente(categorieRecette);
  const estAlimentationDebit =
    type === TYPE_FACTURE.RECUE && categorieDepense === CATEGORIE_DEPENSE.ALIMENTATION;
  // L'alimentation et les ventes de production sont propres à une espèce ; le reste peut être « commun ».
  const avecCommunActivite = !estAlimentationDebit && !estProductionVente;

  // Les comptes proposés (de charges et de produits), selon l’espèce de l’écriture ; ceux de l’inventaire d’abord pour une dépense.
  const { comptesDepense, comptesRecette, optionsCompteDepense, optionsCompteRecette } = optionsDesComptes(
    comptes,
    activite,
    comptesInventaire,
  );

  const compteAffiche =
    type === TYPE_FACTURE.RECUE
      ? categorieDepense === CATEGORIE_DEPENSE.AUTRE
        ? (comptesDepense.find((c) => c.numero === compteDepenseAutre) ??
          COMPTE_PAR_DEPENSE[CATEGORIE_DEPENSE.AUTRE])
        : COMPTE_PAR_DEPENSE[categorieDepense]
      : categorieRecette === CATEGORIE_RECETTE.AUTRE
        ? (comptesRecette.find((c) => c.numero === compteRecetteAutre) ??
          COMPTE_PAR_RECETTE[CATEGORIE_RECETTE.AUTRE])
        : COMPTE_PAR_RECETTE[categorieRecette];

  // --- Actions ---
  const changerActivite = (nouvelle: ActiviteComptable) => {
    setActivite(nouvelle);
    // Les lignes d'alimentation déjà saisies passent au premier aliment de l'espèce si le leur n'en fait pas partie.
    const types = typesAlimentEspece(nouvelle === ACTIVITE_COMMUNE ? especeCourante() : nouvelle);
    const permises = categoriesRecetteActivite(nouvelle);
    if (!permises.includes(categorieRecette)) changerCategorieRecette(premiereCategorieRecette(nouvelle));
    setLignesAlimentation((lignes) =>
      lignes.map((l) =>
        l.activite || l.type === TYPE_ALIMENT.AUTRE || types.includes(l.type) ? l : { ...l, type: types[0] },
      ),
    );
  };

  /** Une écriture propre à une espèce ne peut pas rester « commune » : on revient à l'espèce courante. */
  const rattacherSiCommun = () => setActivite((a) => (a === ACTIVITE_COMMUNE ? especeCourante() : a));

  const fournisseurSelectionne = fournisseurs.find((x) => x.id === fournisseurId);
  /** Une dépense « Autre » d'un fournisseur de la catégorie Chambre d'agriculture : le détail par article. */
  const estChambre =
    type === TYPE_FACTURE.RECUE &&
    categorieDepense === CATEGORIE_DEPENSE.AUTRE &&
    estChambreAgriculture(fournisseurSelectionne);
  /** La catégorie du fournisseur choisi : elle dit si la case « Offert par le fournisseur » s'affiche. */
  const categorieDuFournisseur = fournisseurSelectionne
    ? categorieFournisseurDe(fournisseurSelectionne.categorie)
    : undefined;
  /**
   * Les volets que propose le contact choisi : ceux cochés sur sa fiche, selon le sens de l'écriture (la vente groupée est une recette, les autres des dépenses).
   * Sans volet coché : une écriture simple (cotisation, facture), sans champ.
   */
  const voletsProposes = (
    type === TYPE_FACTURE.RECUE ? fournisseurSelectionne?.volets : clientSelectionne?.volets
  )?.filter((v) => (v === VOLET_COOPERATIVE.VENTE_GROUPEE) === (type === TYPE_FACTURE.EMISE));
  /** Le volet de l'écriture : celui choisi, ou l'unique volet du contact ; « aucun » : l'utilisateur a choisi de ne pas en mettre. */
  const voletCooperative =
    voletChoisi === VOLET_AUCUN ? '' : voletChoisi || (voletsProposes?.length === 1 ? voletsProposes[0] : '');
  const setVoletCooperative = (v: string) => setVoletChoisi(v === '' ? VOLET_AUCUN : v);
  const voletAffiche = (voletsProposes?.length ?? 0) > 0 || voletCooperative !== '';
  /** Une dépense offerte (la case est cochée, la catégorie la propose, et la dépense a des montants que le fournisseur peut offrir : ni la Chambre, ni le carburant). */
  const offertDepense =
    type === TYPE_FACTURE.RECUE &&
    offertDepenseCoche &&
    offertAffiche(categorieDuFournisseur) &&
    !estChambre &&
    categorieDepense !== CATEGORIE_DEPENSE.CARBURANT;
  const totalAlimentation = totalMontants(lignesAlimentation, offertDepense);
  const totalCarburant = totalMontants(lignesCarburant);
  const totalProduction = totalMontants(lignesProduction, offertDepense);
  /** Le total d'une facture de la Chambre : ses articles, plus les boucles qu'elle commande. */
  const totalChambre = totalMontants(lignesChambre) + totalProduction;
  const changerFournisseur = (id: string) => {
    setFournisseurId(id);
    const choisi = fournisseurs.find((x) => x.id === id);
    setTiers(choisi?.nomEntreprise ?? '');
    // Un fournisseur qui ne remet pas de facture : la dépense se note « non facturée » d'office (on peut décocher).
    const categorieTiers = choisi ? categorieFournisseurDe(choisi.categorie) : undefined;
    setSansFacture(
      sansFactureAffichee(categorieTiers) && choisi?.categorie === CATEGORIE_FOURNISSEUR.NON_FACTURABLE,
    );
    // Une case que la catégorie n'affiche pas ne reste pas cochée.
    if (!pasPayeeAffichee(categorieTiers)) setEnAttente(false);
    // La catégorie du fournisseur règle les dépenses possibles : celle qu'elle ne permet pas laisse la place à la première qui l'est.
    if (!categorieDepenseAutorisee(choisi, categorieDepense)) {
      // Dans l'ordre de la catégorie du tiers (un assureur : « Assurances » avant « Autre »), pas dans celui de la liste générale.
      const dansLOrdreDuTiers = depensesDeLaCategorie(categorieFournisseurDe(choisi?.categorie)) ?? [];
      const proposees = categoriesDepenseDuMode();
      const permise =
        dansLOrdreDuTiers.find((c) => proposees.includes(c as CategorieDepense)) ??
        proposees.find((c) => categorieDepenseAutorisee(choisi, c));
      if (permise) changerCategorieDepense(permise as CategorieDepense);
    }
  };

  const changerTypeAide = (v: TypeAide) => {
    setTypeAide(v);
    setTauxImpositionLibre(String(v === TYPE_AIDE.AUTRE ? POURCENTAGE_MIN : tauxImpositionDeLAide(v)));
  };

  const changerCategorieRecette = (v: CategorieRecette) => {
    // Un départ verrouillé reste une vente d'animaux vivants : sa catégorie ne change pas.
    if (departVerrouille) return;
    setCategorieRecette(v);
    // Le détail (et les animaux choisis) d'une vente de viande ne vaut pas pour une autre catégorie : on repart de zéro.
    if (v !== categorieRecette) {
      setPrecision('');
      setAnimaux([]);
      setJeune(undefined);
    }
    if (estCategorieVente(v)) {
      setTauxTvaVente(String(tauxTvaDeLaVente(v)));
      rattacherSiCommun();
    }
  };

  /**
   * Passe de « avec facture » à « sans facture » et inversement. Une recette sans facture ne se choisit que parmi les groupes qui
   * l'acceptent : si la catégorie en cours n'en fait pas partie, la première qui en fait partie prend sa place.
   */
  const basculerAvecFacture = () => {
    const avecLaFacture = !avecFacture;
    setAvecFacture(avecLaFacture);
    if (avecLaFacture || groupeAccepteSansFacture(groupeRecette(categorieRecette, activite))) return;
    const permis = groupesRecetteActivite(activite).find(
      (g) => groupeRecetteAutorise(clientSelectionne, g) && groupeAccepteSansFacture(g),
    );
    if (permis) changerCategorieRecette(categoriesGroupe(permis, activite)[0]);
  };

  const changerCategorieDepense = (v: CategorieDepense) => {
    setCategorieDepense(v);
    setCategoriePerso('');
    setStockArticle('');
    setStockQuantite(undefined);
    setBouclesDebut('');
    if (v === CATEGORIE_DEPENSE.ALIMENTATION) rattacherSiCommun();
    // Un taux par défaut selon la catégorie.
    setTauxTvaAchat(String(v === CATEGORIE_DEPENSE.CARBURANT ? TAUX_TVA_CARBURANT : TAUX_TVA_ACHAT_DEFAUT));
  };

  // Une catégorie ajoutée par l'utilisateur : une recette « autre » dont le compte est celui qu'il a choisi.
  const [categorieAjouteeId, setCategorieAjouteeId] = useState<string | undefined>();
  const categoriesAjouteesActivite = activite === ACTIVITE_COMMUNE ? [] : categoriesAjoutees();
  const categorieAjoutee =
    categorieRecette === CATEGORIE_RECETTE.AUTRE
      ? categoriesAjouteesActivite.find((c) => c.id === categorieAjouteeId)
      : undefined;
  const choisirGroupeRecette = (valeur: string) => {
    const ajoutee = categoriesAjouteesActivite.find((c) => `${PREFIXE_CATEGORIE_AJOUTEE}${c.id}` === valeur);
    if (ajoutee) {
      setCategorieAjouteeId(ajoutee.id);
      changerCategorieRecette(CATEGORIE_RECETTE.AUTRE);
      setCompteRecetteAutre(ajoutee.compte);
      return;
    }
    setCategorieAjouteeId(undefined);
    changerCategorieRecette(categoriesGroupe(valeur as GroupeRecette, activite)[0]);
  };

  // Le choix des catégories de recette a changé (retour de l'écran des catégories) : la recette qui n'est plus proposée laisse la place.
  useEffect(() => {
    if (versionGroupes === 0) return;
    const proposees = groupesRecetteActivite(activite).flatMap((g) => categoriesGroupe(g, activite));
    if (!proposees.includes(categorieRecette) && !categorieAjoutee)
      changerCategorieRecette(premiereCategorieRecette(activite));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionGroupes]);

  /**
   * Vide ce qui est propre à une écriture (montant, description, numéro, lignes) et garde ce qui se répète d'une saisie à
   * l'autre : le type, la date, l'activité, la catégorie, le client ou le fournisseur, la TVA, la nature URSSAF.
   */
  /** La ligne de commande à reprendre après « Enregistrer et en ajouter une autre ». */
  const suiteDeLaCommande = useRef<ElementACommande | null>(null);
  /** Les animaux d'un bon dont le détail de la vente est deviné d'après leur âge : il suit la date de la facture tant qu'on ne le change pas. */
  const animauxAuto = useRef<{ animaux: Chevre[]; etat?: 'vivants' | 'morts'; archive: ArchiveStock } | null>(
    null,
  );

  const repartir = (garderNumero = false) => {
    animauxAuto.current = null;
    setDescription('');
    setMontant('');
    // Une commande qui continue, ou un produit ajouté à la liste : ses produits restent sur la même facture (même numéro).
    if (!suiteDeLaCommande.current && !garderNumero) setNumeroFacture('');
    setEnAttente(false);
    setEcheance('');
    setQuantite('');
    setStockQuantite(undefined);
    setBouclesDebut('');
    setMotifVisite('');
    setPoidsKg('');
    setFraisAbattoir('');
    setTauxTvaFrais('');
    setAnimaux([]);
    setPrecision('');
    setJeune(undefined);
    reinitialiserLesLignes();
  };

  /** Reprend une ligne de commande : sa catégorie (fromage, ou viande / charcuterie), son produit et sa quantité. */
  const appliquerLigne = (ligne: LigneCommande) => {
    // La vente d'une commande : son prix (celui de la ligne) s'impose d'office, en prix personnalisé.
    setPrixPersonnalise(true);
    setPrixDeCommande(String(ligne.prixUnitaire).replace('.', ','));
    // Le total TTC de la ligne (quantité × prix de la commande) : la vente le reprend tout de suite, sans attendre l'affichage du formulaire.
    setMontant(
      String(
        Math.round(totalLigne({ quantite: ligne.quantite, prixUnitaire: ligne.prixUnitaire }) * 100) / 100,
      ).replace('.', ','),
    );
    // Un animal vendu au kilo (cabri, animal sur pied, vivant) : la catégorie Viande, et sa quantité est un poids total en kilos — pas un
    // nombre d'animaux. Le nombre d'animaux se choisit ensuite, à la vente.
    if (estLigneDeViande(ligne.article) && roleDeLaViande(ligne.article) !== undefined) {
      changerCategorieRecette(CATEGORIE_RECETTE.VIANDE);
      setPrecision(ligne.libelle);
      setPoidsKg(String(ligne.quantite).replace('.', ','));
      setQuantite('');
      // Le prix de la ligne d'un animal au kilo est un prix au kilo : la vente se fait au poids.
      setVenduAuPoids(true);
      // Les animaux de la ligne (désignés par leur boucle au bon) sont ceux vendus : ils s'affichent dans « Animaux vendus ».
      setAnimaux(ligne.animalIds ?? []);
      if (ligne.animalIds?.length) setQuantite(String(ligne.animalIds.length));
      return;
    }
    if (estLigneDeViande(ligne.article)) {
      changerCategorieRecette(
        ligne.article.startsWith(`${GENRE_ARTICLE.SAVON}:`)
          ? CATEGORIE_RECETTE.SAVONS
          : CATEGORIE_RECETTE.BOUCHERIE_CHARCUTERIE,
      );
      setPrecision(ligne.libelle);
    } else {
      changerCategorieRecette(CATEGORIE_RECETTE.FROMAGE);
      const code = ligne.article.split(':')[1];
      if ((Object.values(TYPE_FROMAGE) as string[]).includes(code)) {
        setTypeFromage(code as TypeFromage);
        setTypeFromageLibre('');
      } else {
        setTypeFromage(TYPE_FROMAGE.AUTRE);
        setTypeFromageLibre(ligne.libelle);
      }
    }
    // Des lots réservés pour cette ligne : ils sont vendus avec elle (suivi des lots), leur nombre fait la quantité.
    const lots = ligne.lotIds ?? [];
    setFromages(lots);
    setQuantite(String(lots.length > 0 ? lots.length : ligne.quantite));
  };

  /** Reprend un élément d'une commande : une ligne, ou les animaux réservés (vente sans facture, détail deviné d'après leur âge). */
  const appliquerElement = async (element: ElementACommande) => {
    if (element.type === 'ligne') return appliquerLigne(element.ligne);
    changerCategorieRecette(CATEGORIE_RECETTE.VIANDE);
    setAnimaux(element.ids);
    // Vivants ou morts, comme dit à la réservation.
    setEtatAnimaux(element.etat ?? '');
    const [tous, archive] = await Promise.all([listTousLesAnimauxDeLEspece(), lireArchiveStock()]);
    const choisis = tous.filter((a) => element.ids.includes(a.id));
    // Le détail de la vente d'après l'âge à la date de la facture : « Cabris » pour des petits, sinon la ligne des adultes (vivants s'ils
    // sont remis vivants, sinon sur pied).
    animauxAuto.current = { animaux: choisis, etat: element.etat, archive };
    const { libelle, petits } = detailDesAnimaux(
      choisis,
      element.etat,
      estDateISO(date) ? date : todayISO(),
      archive,
    );
    if (libelle) setPrecision(libelle);
    // Le nombre d'animaux, et petits ou adultes ; leur poids est repris par le formulaire (voir ChampsVenteViande).
    setQuantite(String(element.ids.length));
    setJeune(petits);
  };

  /** La date de la facture change : le détail deviné (cabris ou chèvre) suit, tant qu'on ne l'a pas choisi soi-même. */
  const changerDate = (nouvelle: string) => {
    setDate(nouvelle);
    const auto = animauxAuto.current;
    if (!auto || !estDateISO(nouvelle)) return;
    const { libelle, petits } = detailDesAnimaux(auto.animaux, auto.etat, nouvelle, auto.archive);
    if (libelle) setPrecision(libelle);
    setJeune(petits);
  };

  /** Un détail choisi à la main : il ne suit plus la date. */
  const choisirDetail = (detail: string) => {
    animauxAuto.current = null;
    setPrecision(detail);
  };

  /** Une vente basée sur une commande : le contact, le circuit, le paiement, puis les éléments choisis, un à un. */
  const demarrerCommande = (c: Commande, elements: ElementACommande[], idsAnimaux: string[]) => {
    // Une commande se facture en vente : c'est un crédit (recette), pas un débit.
    setType(TYPE_FACTURE.EMISE);
    setCommande(c);
    setFileDeLaCommande(elements);
    setOrdreDuBon(elements.map(cleElement));
    setEnCoursCle(null);
    setAnimauxDuBon(idsAnimaux);
    if (c.clientId) choisirClient(c.clientId);
    // Le circuit est celui du contact ; celui de la commande ne sert que sans circuit privilégié.
    if (!clients.find((x) => x.id === c.clientId)?.circuit) setCircuit(c.circuit ?? '');
    setEnAttente(!!c.enAttente);
    setEcheance(c.echeance ?? '');
    // Une commande déjà livrée en partie : les lignes qui restent vont sur la même facture que les premières.
    const premiereVente = c.venteIds?.[0];
    if (premiereVente) {
      getVente(premiereVente)
        .then((v) => {
          if (v?.numeroFacture) setNumeroFacture(v.numeroFacture);
        })
        .catch(() => undefined);
    }
    // Le premier produit s'affiche ; une fois repris, chaque produit du bon s'ajoute à la facture à son tour.
    if (elements[0]) {
      setAutoEnCours(true);
      void appliquerElement(elements[0]).then(() => setEtapeAuto((n) => n + 1));
    }
  };

  /** Vrai dès qu'une donnée est saisie (les choix par défaut ne comptent pas) : quitter alors demande confirmation. */
  const saisieCommencee =
    description.trim() !== '' ||
    montant.trim() !== '' ||
    tiers.trim() !== '' ||
    numeroFacture.trim() !== '' ||
    produitsEnAttente.length > 0 ||
    quantite.trim() !== '' ||
    poidsKg.trim() !== '' ||
    fraisAbattoir.trim() !== '' ||
    bouclesDebut.trim() !== '' ||
    motifVisite.trim() !== '' ||
    animaux.length > 0 ||
    fromages.length > 0 ||
    stockArticle !== '' ||
    clientId !== '' ||
    fournisseurId !== '';
  const sortie = useConfirmerSortie(saisieCommencee);

  /** Une vente de facture se saisit en liste de produits (sauf un départ verrouillé, qui reste une vente seule). */
  const listeProduits = type === TYPE_FACTURE.EMISE && !departVerrouille;

  /**
   * Enregistre les produits d'une facture : chaque vente (avec sa sortie du cheptel), puis le bon de commande une seule fois, avec
   * toutes ses ventes et les lignes ou animaux qu'elles règlent.
   */
  /**
   * Le poids de la facture (viande) devient le poids de tout le lot du jour d'abattage : le lot de ce jour (sa date d'abattoir, ou celle
   * de la vente à défaut). Plusieurs produits du même jour s'additionnent.
   */
  const reporterLesPoidsSurLesLots = async (ventesEnregistrees: Awaited<ReturnType<typeof enregistrerLaVente>>[]) => {
    const parJour = new Map<string, number>();
    for (const v of ventesEnregistrees) {
      if (v.categorie !== CATEGORIE_VENTE.VIANDE || !(v.poidsKg && v.poidsKg > 0)) continue;
      const jour = v.dateAbattoir || v.date;
      parJour.set(jour, (parJour.get(jour) ?? 0) + v.poidsKg);
    }
    if (parJour.size === 0) return;
    let lots = settings.exploitation?.lots ?? [];
    for (const [jour, poids] of parJour) lots = poserLePoidsDuLot(lots, jour, Math.round(poids * 100) / 100);
    await patchSettings({ exploitation: { ...settings.exploitation, lots } });
  };

  const enregistrerLesProduits = async (liste: ProduitEnAttente[]) => {
    const ventes: Awaited<ReturnType<typeof enregistrerLaVente>>[] = [];
    // Encaissé ou à encaisser : le choix de la facture vaut pour chacun de ses produits.
    const paiement = {
      payee: enAttente ? false : undefined,
      echeance: enAttente && echeance ? echeance : undefined,
    };
    // Une facture sans numéro : ses produits se regroupent par leur document (un identifiant automatique et invisible). Avec un numéro,
    // c'est le numéro qui les regroupe.
    const groupe = numeroFacture.trim()
      ? undefined
      : (groupeFacture ?? (liste.length > 1 ? generateId() : undefined));
    for (const p of liste) {
      if (!p.vente) continue;
      const enregistree = await enregistrerLaVente({ ...p.vente, ...paiement, groupe }, commande?.id);
      await sortirLesAnimauxDeLaVente(enregistree);
      ventes.push(enregistree);
    }
    await reporterLesPoidsSurLesLots(ventes);
    if (commande && ventes.length > 0) {
      const pris = liste.flatMap((p) => (p.element ? [p.element] : []));
      const lignesPrises = pris.flatMap((el) => (el.type === 'ligne' ? [el.ligne.id] : []));
      // Les animaux d'un élément « animaux », ou ceux d'une ligne au kilo, sont pris par cette vente.
      const animauxPris = pris.flatMap((el) => (el.type === 'animaux' ? el.ids : (el.ligne.animalIds ?? [])));
      const restantsAnimaux = animauxDuBon.filter((id) => !animauxPris.includes(id));
      const mise: Commande = {
        ...commande,
        venteIds: [...(commande.venteIds ?? []), ...ventes.map((v) => v.id)],
        lignesFacturees: [...(commande.lignesFacturees ?? []), ...lignesPrises],
      };
      const complete = elementsAFacturer(mise, restantsAnimaux).length === 0;
      await enregistrerCommande(
        complete
          ? { ...mise, statut: STATUT_COMMANDE.LIVREE, dateLivraison: ventes[ventes.length - 1].date }
          : mise,
      );
    }
  };

  /** L'élément du bon affiché dans la saisie : celui touché dans la liste, sinon le premier qui reste. */
  const elementCourant = (): ElementACommande | undefined =>
    fileDeLaCommande.find((e) => cleElement(e) === enCoursCle) ?? fileDeLaCommande[0];

  /** Un élément du bon pas encore saisi, touché dans la liste : il s'affiche dans la fenêtre, sans changer l'ordre des lignes. */
  const choisirAFaire = (index: number) => {
    const element = fileDeLaCommande[index];
    if (!element) return;
    setEnCoursCle(cleElement(element));
    repartir(true);
    appliquerElement(element);
  };

  /** Remet un élément du bon à sa place d'origine (parmi ceux qui restent à saisir). */
  const remettreDansLOrdre = (element: ElementACommande): ElementACommande[] => {
    const rang = (e: ElementACommande) => ordreDuBon.indexOf(cleElement(e));
    const position = fileDeLaCommande.findIndex((e) => rang(e) > rang(element));
    return position < 0
      ? [...fileDeLaCommande, element]
      : [...fileDeLaCommande.slice(0, position), element, ...fileDeLaCommande.slice(position)];
  };

  /**
   * Une facture de prestations (ou d'autres recettes) : une ligne par prestation (son libellé et son montant TTC), enregistrée d'un
   * coup dans une seule facture.
   */
  const enregistrerLesPrestations = async (liste: ProduitEnAttente[]) => {
    const dernier = liste[liste.length - 1].facture;
    const lignes: NonNullable<FactureSaisie['lignesRecette']> = liste.flatMap((p) =>
      p.facture ? [{ id: generateId(), libelle: p.libelle, montant: p.facture.montant }] : [],
    );
    if (!dernier || lignes.length === 0) return;
    const facture: FactureSaisie = {
      ...dernier,
      description: lignes
        .map((l) => l.libelle)
        .filter(Boolean)
        .join(' · '),
      montant: lignes.reduce((t, l) => t + l.montant, 0),
      lignesRecette: lignes,
    };
    await enregistrerLaDepense(facture, {
      date,
      tiers,
      achatAnimaux: false,
      animauxAchetes: [],
      envoiAnimaux: false,
      animauxEnvoyes: [],
      lotId: undefined,
    });
  };

  /** Enregistre la liste : une facture de prestations, ou les ventes d'une facture. */
  const enregistrerLaListe = async (liste: ProduitEnAttente[]) => {
    if (liste.some((p) => p.facture)) await enregistrerLesPrestations(liste);
    else await enregistrerLesProduits(liste);
  };

  /** Rouvre un produit de la liste : ses valeurs reviennent dans la saisie, et il quitte la liste jusqu'à « Valider » (ou « Annuler »). */
  const modifierProduit = (index: number) => {
    const produit = produitsEnAttente[index];
    if (!produit) return;
    const v = produit.vente;
    setProduitEnEdition({ index, produit });
    setProduitsEnAttente(produitsEnAttente.filter((_, i) => i !== index));
    // Un bon de commande : le produit rouvert repasse en tête du bon ; la saisie le montre.
    if (commande && produit.element) {
      setFileDeLaCommande(remettreDansLOrdre(produit.element));
      setEnCoursCle(cleElement(produit.element));
    }
    // Une prestation de facture : son libellé et son montant reviennent dans la saisie.
    if (produit.facture) {
      setDescription(produit.libelle);
      setMontant(String(produit.facture.montant).replace('.', ','));
      return;
    }
    if (!v) return;
    setCategorieRecette(v.categorie as CategorieRecette);
    if (v.typeFromage) setTypeFromage(v.typeFromage);
    setTypeFromageLibre(v.typeFromageLibre ?? '');
    setQuantite(String(v.quantite));
    setUnite(v.unite);
    setMontant(v.prix !== undefined ? String(v.prix).replace('.', ',') : '');
    setTauxTvaVente(v.tauxTva !== undefined ? String(v.tauxTva) : '');
    setPrecision(v.precision ?? '');
    setFromages((v.fromages ?? '').split(';').filter(Boolean));
    setAnimaux((v.animaux ?? '').split(';').filter(Boolean));
    setPoidsKg(v.poidsKg !== undefined ? String(v.poidsKg).replace('.', ',') : '');
    setJeune(v.jeune);
    setEtatAnimaux(v.etatAnimaux ?? '');
    setDateAbattoir(v.dateAbattoir ?? '');
    setVenduAuPoids(v.unite === UNITE_VENTE.KG);
    setPrixPersonnalise(false);
  };

  /** Retire un produit de la liste de la facture. Un produit venu d'un bon de commande retourne parmi ceux à saisir. */
  const supprimerProduit = (index: number) => {
    const produit = produitsEnAttente[index];
    if (!produit) return;
    setProduitsEnAttente(produitsEnAttente.filter((_, i) => i !== index));
    if (produitEnEdition && produitEnEdition.index > index) {
      setProduitEnEdition({ ...produitEnEdition, index: produitEnEdition.index - 1 });
    }
    if (commande && produit.element) setFileDeLaCommande(remettreDansLOrdre(produit.element));
  };

  /** « Annuler » dans la fenêtre d'un produit : une modification remet le produit à sa place ; une nouvelle saisie est abandonnée. */
  const annulerSaisie = () => {
    if (produitEnEdition) {
      const liste = [...produitsEnAttente];
      liste.splice(produitEnEdition.index, 0, produitEnEdition.produit);
      setProduitsEnAttente(liste);
      setProduitEnEdition(null);
      repartir(true);
      if (commande && produitEnEdition.produit.element) {
        // L'élément rouvert retourne à sa place parmi ceux qui restent ; la saisie affiche le suivant.
        const element = produitEnEdition.produit.element;
        const reste = fileDeLaCommande.filter((e) => cleElement(e) !== cleElement(element));
        setFileDeLaCommande(reste);
        setEnCoursCle(null);
        if (reste[0]) appliquerElement(reste[0]);
      }
    }
  };

  /** Enregistre l'écriture, puis ferme l'écran ; avec `enchainer`, reste dessus pour saisir la suivante. */
  const enregistrer = async (enchainer = false, ajouter = false) => {
    setEnregistrement(true);
    try {
      // Une commande dont des produits restent à saisir : « Enregistrer » ne les laisse pas de côté, ils s'ajoutent d'abord avec « + ».
      const courant = elementCourant();
      const aSaisir = fileDeLaCommande.filter((e) => !courant || cleElement(e) !== cleElement(courant));
      if (!ajouter && commande && aSaisir.length > 0) {
        setErreur({
          titre: TEXTES.comptabilite.nouvelleEcriture.produitsRestants(aSaisir.length),
          message: TEXTES.comptabilite.nouvelleEcriture.produitsRestantsAide,
        });
        return;
      }
      // Des produits dans la liste et aucune saisie en cours : on enregistre la liste telle quelle, sur la même facture.
      // Une fois un produit rangé, la saisie se remet d'elle-même : le jour d'abattage reprend ses animaux et sa quantité, le montant se
      // recalcule, et le prix personnalisé ou les fromages restent d'un produit à l'autre. Rien de tout cela n'est une saisie.
      // Seul un poids saisi (ou des fromages, ou un prix libre hors viande et fromage) compte alors.
      const viande = categorieRecette === CATEGORIE_RECETTE.VIANDE;
      const fromage = categorieRecette === CATEGORIE_RECETTE.FROMAGE;
      const saisieEnCours =
        produitsEnAttente.length === 0
          ? montant.trim() !== '' ||
            poidsKg.trim() !== '' ||
            fromages.length > 0 ||
            quantite.trim() !== '' ||
            precision.trim() !== '' ||
            animaux.length > 0
          : parseDecimal(poidsKg) > 0 || (fromage && fromages.length > 0) || (!viande && !fromage && prixPersonnalise && montant.trim() !== '');
      if (!ajouter && produitsEnAttente.length > 0 && !saisieEnCours) {
        await enregistrerLaListe(produitsEnAttente);
        setProduitsEnAttente([]);
        sortie.laisserPartir();
        retour();
        return;
      }
      // Les contrôles de ce que la saisie désigne : animaux et poids d'une vente, lots, animaux achetés ou envoyés d'une dépense.
      const achatAnimaux =
        type === TYPE_FACTURE.RECUE && categorieDepense === CATEGORIE_DEPENSE.ANIMAUX_VIVANTS;
      const envoiAnimaux =
        type === TYPE_FACTURE.RECUE && categorieDepense === CATEGORIE_DEPENSE.ANIMAUX_VIVANTS_VENTE;
      const erreurDeSaisie = await controlerAvantEnregistrement({
        type,
        categorieRecette,
        categorieDepense,
        activite,
        precision,
        animaux,
        poidsKg,
        venduAuPoids,
        estProductionVente,
        typeFromage,
        typeFromageLibre,
        fromages,
        animauxAchetes,
        animauxEnvoyes,
        lotId,
        lotSansDocument,
        motif,
        vehiculeId,
      });
      if (erreurDeSaisie) {
        setErreur(erreurDeSaisie);
        return;
      }
      // Pour l'état des animaux : le rôle de la ligne choisie (cabris, sur pied, vivant), et un client de catégorie Abattoir.
      const roleDuDetail =
        categorieRecette === CATEGORIE_RECETTE.VIANDE
          ? roleDeLaLigneDeLaVente(
              { categorie: CATEGORIE_VENTE.VIANDE, precision, activite },
              await lireArchiveStock(),
            )
          : undefined;
      const resultat = construireEcriture({
        roleDuDetail,
        clientAbattoir: estClientAbattoir(clientSelectionne),
        activite,
        type,
        date,
        tiers,
        description: description.trim() || categorieAjoutee?.nom || '',
        montant,
        categorieDepense,
        stockArticle,
        stockQuantite,
        bouclesDebut,
        motifVisite,
        ajouterVisite,
        lignesAlimentation,
        lignesProduction,
        lignesChambre: estChambre ? lignesChambre : undefined,
        lignesVeterinaire,
        lignesCarburant,
        categorieRecette,
        typeFromage,
        typeFromageLibre,
        quantite,
        unite,
        typeAide,
        typeAideLibre,
        tauxImpositionLibre,
        compteDepenseAutre,
        categoriePerso,
        compteRecetteAutre,
        tauxTvaVente,
        tauxTvaAchat,
        poidsKg,
        jeune,
        etatAnimaux,
        animaux,
        fromages,
        dateAbattoir,
        fraisAbattoir,
        tauxTvaFrais,
        precision,
        clientSelectionne,
        estProductionVente,
        avecFacture,
        numeroFacture,
        departVerrouille,
        enAttente,
        sansFacture,
        offertDepense,
        cadeauMontant: cadeauMontantDepense,
        echeance,
        atelier,
        vehiculeId,
        objetAssurance,
        motif,
        voletCooperative,
        elementAgri,
        reajustement,
        offert: offertCoche && estProductionVente,
        cadeauProduit,
        venduAuPoids,
        prixUnitairePersonnalise: prixPersonnalise ? parseDecimal(prixUnitaireSaisi) || undefined : undefined,
        fraisOfferts: cadeauFrais,
        natureUrssaf,
        circuit,
      });
      if ('erreur' in resultat) {
        setErreur(resultat.erreur);
        return;
      }
      if ('facture' in resultat) {
        const message = erreurAchatBoucles(await lireArchiveStock(), resultat.facture);
        if (message) {
          setErreur({ titre: message });
          return;
        }
      }
      if ('vente' in resultat) {
        const venteSaisie: VenteSaisie = lotId ? { ...resultat.vente, lotId } : resultat.vente;
        if (listeProduits) {
          // Une vente de facture : le produit rejoint la liste (« + »), ou la facture s'enregistre avec tous ses produits.
          // Un bon de commande : le produit règle l'élément affiché, et le suivant s'affiche.
          const element = commande ? elementCourant() : undefined;
          const produit: ProduitEnAttente = {
            vente: venteSaisie,
            libelle: libelleDuProduit(venteSaisie),
            element,
          };
          if (ajouter && produitsEnAttente.some((p) => p.facture)) {
            setErreur({ titre: TEXTES.comptabilite.nouvelleEcriture.melangeVentesPrestations });
            return;
          }
          if (ajouter) {
            const liste = [...produitsEnAttente];
            // Un produit rouvert reprend sa place dans la liste.
            if (produitEnEdition) liste.splice(produitEnEdition.index, 0, produit);
            else liste.push(produit);
            setProduitsEnAttente(liste);
            setProduitEnEdition(null);
            derniereAjoutReussie.current = true;
            if (commande) {
              // L'élément saisi quitte le bon ; le premier de ceux qui restent s'affiche.
              const reste = element
                ? fileDeLaCommande.filter((e) => cleElement(e) !== cleElement(element))
                : fileDeLaCommande;
              setFileDeLaCommande(reste);
              setEnCoursCle(null);
              repartir(true);
              if (reste[0]) await appliquerElement(reste[0]);
              else setAutoEnCours(false);
              setEtapeAuto((n) => n + 1);
            } else {
              repartir(true);
            }
            return;
          }
          await enregistrerLesProduits([...produitsEnAttente, produit]);
          setProduitsEnAttente([]);
          sortie.laisserPartir();
          retour();
          return;
        }
        // Une vente seule, hors liste : elle s'enregistre tout de suite.
        const vente = await enregistrerLaVente(venteSaisie, commande?.id);
        // Une vente de commande : elle s'ajoute au bon, livré quand tout est passé en vente (les lignes, et les animaux réservés).
        let suite: ElementACommande | undefined;
        if (commande && fileDeLaCommande[0]) {
          const fait = fileDeLaCommande[0];
          const restantsAnimaux =
            fait.type === 'animaux' ? animauxDuBon.filter((id) => !fait.ids.includes(id)) : animauxDuBon;
          const mise: Commande = {
            ...commande,
            venteIds: [...(commande.venteIds ?? []), vente.id],
            lignesFacturees:
              fait.type === 'ligne'
                ? [...(commande.lignesFacturees ?? []), fait.ligne.id]
                : commande.lignesFacturees,
          };
          const complete = elementsAFacturer(mise, restantsAnimaux).length === 0;
          const enregistree = await enregistrerCommande(
            complete ? { ...mise, statut: STATUT_COMMANDE.LIVREE, dateLivraison: vente.date } : mise,
          );
          suite = fileDeLaCommande[1];
          setAnimauxDuBon(restantsAnimaux);
          setFileDeLaCommande(fileDeLaCommande.slice(1));
          setCommande(suite ? enregistree : null);
          if (enchainer && suite) suiteDeLaCommande.current = suite;
        }
        // Les animaux vendus quittent le cheptel (abattoir, morte ou vendue, selon la vente).
        await sortirLesAnimauxDeLaVente(vente);
        await reporterLesPoidsSurLesLots([vente]);
      } else if (listeProduits) {
        // Une prestation (ou une autre recette) : sa ligne rejoint la liste ; la facture s'enregistre avec toutes ses lignes.
        if (!resultat.facture.description.trim()) {
          setErreur({ titre: TEXTES.comptabilite.nouvelleEcriture.libelleRequis });
          return;
        }
        const produit: ProduitEnAttente = {
          facture: resultat.facture,
          libelle: resultat.facture.description,
        };
        if (ajouter) {
          if (produitsEnAttente.some((p) => p.vente)) {
            setErreur({ titre: TEXTES.comptabilite.nouvelleEcriture.melangeVentesPrestations });
            return;
          }
          const liste = [...produitsEnAttente];
          if (produitEnEdition) liste.splice(produitEnEdition.index, 0, produit);
          else liste.push(produit);
          setProduitsEnAttente(liste);
          setProduitEnEdition(null);
          derniereAjoutReussie.current = true;
          repartir(true);
          return;
        }
        await enregistrerLaListe([...produitsEnAttente, produit]);
        setProduitsEnAttente([]);
        sortie.laisserPartir();
        retour();
        return;
      } else {
        // Les fiches des animaux achetés ou envoyés, le stock acheté et la visite du vétérinaire suivent la dépense.
        const facture = await enregistrerLaDepense(resultat.facture, {
          date,
          tiers,
          achatAnimaux,
          animauxAchetes,
          envoiAnimaux,
          animauxEnvoyes,
          lotId: envoiAnimaux ? lotId : undefined,
        });
        // La facture de l'abattoir se lie à son lot (créé avant, au départ des animaux) : le lot garde sa date et son document.
        if (envoiAnimaux && lotId) {
          await patchSettings({
            exploitation: {
              ...settings.exploitation,
              lots: lierLaFactureAuLot(settings.exploitation?.lots ?? [], lotId, facture.id),
            },
          });
        }
      }
      if (enchainer) {
        repartir();
        setEnchainees((n) => n + 1);
        // Une commande qui a d'autres lignes : la suivante est reprise.
        if (suiteDeLaCommande.current) {
          await appliquerElement(suiteDeLaCommande.current);
          setEnAttente(!!commande?.enAttente);
          setEcheance(commande?.echeance ?? '');
        }
        suiteDeLaCommande.current = null;
      } else {
        sortie.laisserPartir();
        retour();
      }
    } finally {
      setEnregistrement(false);
    }
  };

  // Un bon de commande : chaque produit restant s'ajoute à la facture à son tour, avec ses lots, ses boucles et son prix. Un échec arrête la suite
  // (le produit reste à corriger dans la saisie).
  useEffect(() => {
    if (!autoEnCours || etapeAuto === dernierTraiteAuto.current) return;
    dernierTraiteAuto.current = etapeAuto;
    // Plus rien à ajouter : la suite est arrêtée dans l'ajout du dernier produit.
    if (fileDeLaCommande.length === 0) return;
    derniereAjoutReussie.current = false;
    // Différé d'un tour : l'ajout se fait après le rendu, avec la saisie à jour.
    void Promise.resolve()
      .then(() => enregistrer(false, true))
      .then(() => {
        if (!derniereAjoutReussie.current) setAutoEnCours(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEnCours, etapeAuto]);

  return {
    // champs communs
    activite,
    changerActivite,
    avecCommunActivite,
    type,
    setType,
    date,
    setDate: changerDate,
    anneeImposee,
    anneeActive: settings.anneeActive,
    toutesAnnees: !!settings.toutesAnnees,
    setAnneeActive,
    choisirToutesAnnees,
    description,
    setDescription,
    // Une vente offerte au client : le total est de 0 € (le montant calculé revient dès qu'on décoche).
    montant: offertCoche && estProductionVente ? '0,00' : montant,
    setMontant,
    enregistrement,
    sortie,
    erreur,
    setErreur,
    enregistrer,
    /** Une vente de facture : « + » ajoute le produit saisi à la liste, qui s'enregistre au « Enregistrer ». */
    listeProduits,
    produitsEnAttente: produitsEnAttente.map((p) => ({
      libelle: p.libelle,
      quantite: p.vente?.quantite ?? 1,
      prix: p.vente ? p.vente.prix : p.facture?.montant,
      tauxTva: p.vente ? p.vente.tauxTva : p.facture?.tauxTva,
    })),
    tauxTvaDeLigne,
    ajouterProduit: async (): Promise<boolean> => {
      derniereAjoutReussie.current = false;
      await enregistrer(false, true);
      return derniereAjoutReussie.current;
    },
    modifierProduit,
    supprimerProduit,
    choisirAFaire,
    annulerSaisie,
    enEdition: produitEnEdition !== null,
    enchainees,
    annuler: retour,
    // débit
    categorieDepense,
    changerCategorieDepense,
    stockArticle,
    setStockArticle,
    stockQuantite,
    setStockQuantite,
    bouclesDebut,
    setBouclesDebut,
    motifVisite,
    setMotifVisite,
    ajouterVisite,
    setAjouterVisite,
    lignesAlimentation,
    setLignesAlimentation,
    lignesCarburant,
    setLignesCarburant,
    lignesProduction,
    setLignesProduction,
    totalProduction,
    lignesChambre,
    setLignesChambre,
    lignesVeterinaire,
    setLignesVeterinaire,
    totalChambre,
    estChambre,
    totalAlimentation,
    totalCarburant,
    animauxAchetes,
    setAnimauxAchetes,
    animauxEnvoyes,
    setAnimauxEnvoyes,
    lotId,
    setLotId,
    lotChoisi,
    lotSansDocument,
    prixPersonnalise,
    setPrixPersonnalise,
    venduAuPoids,
    setVenduAuPoids,
    prixUnitaireSaisi,
    setPrixUnitaireSaisi,
    tauxTvaAchat,
    setTauxTvaAchat,
    compteDepenseAutre,
    setCompteDepenseAutre,
    categoriePerso,
    setCategoriePerso,
    optionsCompteDepense,
    fournisseurs,
    fournisseurId,
    fournisseurSelectionne,
    changerFournisseur,
    // crédit
    categorieRecette,
    changerCategorieRecette,
    estProductionVente,
    typeFromage,
    setTypeFromage,
    typeFromageLibre,
    setTypeFromageLibre,
    quantite,
    setQuantite,
    unite,
    setUnite,
    poidsKg,
    setPoidsKg,
    jeune,
    setJeune,
    etatAnimaux,
    setEtatAnimaux,
    animaux,
    departVerrouille,
    /** Une vente de commande : le client, le circuit, le produit, le poids et les animaux réservés viennent du bon, verrouillés. */
    commandeVerrouillee: !!commande,
    fromages,
    setFromages,
    dateAbattoir,
    setDateAbattoir,
    fraisAbattoir,
    setFraisAbattoir,
    tauxTvaFrais,
    setTauxTvaFrais,
    setAnimaux,
    precision,
    setPrecision: choisirDetail,
    groupeRecette: groupeRecette(categorieRecette, activite),
    groupesRecette: groupesRecetteActivite(activite),
    /**
     * Les choix de la liste « Catégorie de recette » : celles d'office, puis celles que l'utilisateur a ajoutées. Sans facture, seules
     * les catégories qui acceptent la vente sans facture sont proposées.
     */
    optionsGroupesRecette: [
      ...groupesRecetteActivite(activite)
        .filter(
          (g) => groupeRecetteAutorise(clientSelectionne, g) && (avecFacture || groupeAccepteSansFacture(g)),
        )
        .map((g) => ({
          value: g as string,
          label: LABEL_GROUPE_RECETTE[g],
        })),
      ...(groupeRecetteAutorise(clientSelectionne, GROUPE_RECETTE.AUTRE)
        ? categoriesAjouteesActivite
        : []
      ).map((c) => ({
        value: `${PREFIXE_CATEGORIE_AJOUTEE}${c.id}`,
        label: c.nom,
      })),
    ],
    groupeRecetteAffiche: categorieAjoutee
      ? `${PREFIXE_CATEGORIE_AJOUTEE}${categorieAjoutee.id}`
      : (groupeRecette(categorieRecette, activite) as string),
    choisirGroupeRecette,
    categorieAjoutee,
    categoriesDuGroupe: categoriesGroupe(groupeRecette(categorieRecette, activite), activite),
    changerGroupeRecette: (groupe: GroupeRecette) =>
      changerCategorieRecette(categoriesGroupe(groupe, activite)[0]),
    typeAide,
    changerTypeAide,
    typeAideLibre,
    setTypeAideLibre,
    tauxImpositionLibre,
    setTauxImpositionLibre,
    compteRecetteAutre,
    setCompteRecetteAutre,
    optionsCompteRecette,
    tauxTvaVente,
    setTauxTvaVente,
    clients,
    clientId,
    setClientId,
    choisirClient,
    prixLibre,
    fraisAbattoirAffiches,
    numeroFactureLibre,
    reajustementPossible,
    reajustement,
    setReajustement,
    offert: offertCoche,
    setOffert,
    cadeauProduit,
    setCadeauProduit,
    cadeauFrais,
    setCadeauFrais,
    commande,
    demarrerCommande,
    elementsDeLaCommande: fileDeLaCommande,
    // affichage
    compteAffiche,
    avecFacture,
    setAvecFacture,
    basculerAvecFacture,
    atelier,
    setAtelier,
    vehiculeId,
    setVehiculeId,
    objetAssurance,
    setObjetAssurance,
    motif,
    setMotif,
    voletCooperative,
    setVoletCooperative,
    voletsProposes,
    voletAffiche,
    elementAgri,
    setElementAgri,
    clientSelectionne,
    enAttente,
    setEnAttente,
    sansFacture,
    setSansFacture,
    offertDepense,
    offertDepenseCoche,
    setOffertDepense,
    cadeauMontantDepense,
    setCadeauMontantDepense,
    echeance,
    setEcheance,
    circuit,
    setCircuit,
    numeroFacture,
    setNumeroFacture,
    natureUrssaf,
    setNatureUrssaf,
  };
}

export type EtatNouvelleEcriture = ReturnType<typeof useNouvelleEcriture>;
