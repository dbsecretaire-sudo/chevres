import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { BadgeAlerte } from '@/shared/components/BadgeAlerte';
import { CalendrierMois, type MarqueJour } from '@/shared/components/CalendrierMois';
import { ChampRecherche } from '@/shared/components/ChampRecherche';
import { correspondALaRecherche } from '@/features/berger/services/rechercheCommandes';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { DateField } from '@/shared/components/DateField';
import { FormField } from '@/shared/components/FormField';
import { Checkbox } from '@/shared/components/Checkbox';
import { ClavierNumerique } from '@/features/berger/components/ClavierNumerique';
import { styles as stylesRoles } from '@/shared/styles/roles/Roles.styles';
import { enregistrerCommande, lireArchiveCommercial, supprimerCommande } from '@/features/commercial/repository';
import type { ArchiveCommercial, Commande, LigneCommande } from '@/features/commercial/types';
import {
  commandeOuverte,
  encaisserCommande,
  estLigneAuKilo,
  manquePourPayer,
  prixDuTarif,
  retirerVentesDeLaCommande,
  totalCommande,
  totalDuBon,
} from '@/features/commercial/services/commandes';
import { especeCourante } from '@/shared/dictionnaire/animaux';
import { creerClient, listClients } from '@/features/clients/repository';
import type { Client } from '@/features/clients/types';
import { categorieDuClient } from '@/features/clients/services/categorie';
import { CATEGORIE_CLIENT } from '@/shared/constants/clients';
import { lireArchiveStock } from '@/features/stock/repository';
import { articlesDuGenre, cleArticle, type ArticleAffiche } from '@/features/stock/services/stock';
import { TYPE_FROMAGE } from '@/shared/constants/comptabilite';
import { TYPE_ANIMAL_ETABLISSEMENT } from '@/shared/constants/etablissements';
import { CIRCUIT_VENTE, JOURS_AVANT_LIVRAISON, STATUT_COMMANDE } from '@/shared/constants/commercial';
import { GENRE_ARTICLE } from '@/shared/constants/stock';
import { SelectModalMultiple } from '@/shared/components/SelectModalMultiple';
import { listTousLesAnimauxDeLEspece, saveChevre } from '@/features/cheptel/repository/chevres';
import { disponiblesPourLaCommande, liberer, reserver, reservesDeLaCommande } from '@/features/cheptel/services/reservations';
import { libelleChevreAvecDate } from '@/features/cheptel/utils/chevreLabel';
import type { Chevre } from '@/features/cheptel/types';
import { STATUT_CHEVRE } from '@/shared/constants/cheptel';
import { listToutesVentes } from '@/features/comptabilite/repository/ventes';
import type { Vente } from '@/features/comptabilite/types';
import { idsDesAnimaux } from '@/features/comptabilite/utils/ventes';
import { noterAEnvoyer } from '@/shared/storage/aEnvoyer';
import { dansUnGroupe } from '@/shared/storage/depot';
import { commonStyles } from '@/shared/styles/commonStyles';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';
import { ajouterJours, moisDe, type MoisCalendrier } from '@/shared/utils/calendrier';
import { formatDateFR, formatMontant, todayISO } from '@/shared/utils/dates';
import { generateId } from '@/shared/utils/id';
import { nomComplet } from '@/shared/utils/personne';
import { parseDecimal } from '@/shared/utils/nombres';

const T = TEXTES.roles.berger;

/**
 * Payée : l'argent est encaissé. Une commande livrée en mode avancé l'est ; une commande ouverte ne l'est qu'une fois encaissée ici
 * (ses ventes sont alors liées). Une commande ouverte sans vente liée reste à encaisser, même sans « à encaisser » coché.
 */
function estPayee(c: Commande): boolean {
  return !c.enAttente && (c.statut === STATUT_COMMANDE.LIVREE || (c.venteIds?.length ?? 0) > 0);
}

/** Ce que dit une ligne dans la liste : « Cabris × 20 · 160 kg » ; tant que le poids manque, « Cabris × 20 ». */
function texteDeLigne(l: LigneCommande): string {
  if (!estLigneAuKilo(l.article)) return `${l.libelle} × ${l.quantite}`;
  const animaux = l.nombre ? `${l.nombre} ${l.libelle.toLowerCase()}` : l.libelle.toLowerCase();
  return l.quantite > 0 ? `${animaux} - ${l.quantite} kg` : animaux;
}

/**
 * Les catégories de client proposées pour une commande. « Association agricole » et « Non facturable » sont des catégories de fournisseur : aucun
 * client ne les porte, elles ne figurent donc pas ici. Une fiche sans catégorie n'est pas proposée (elle tomberait sinon dans « Particulier »).
 */
const CATEGORIES_CLIENT_COMMANDE: readonly string[] = [CATEGORIE_CLIENT.PARTICULIER, CATEGORIE_CLIENT.ENTREPRISE];

/** Une ligne de choix (un client, un produit) : pleine largeur, une seule ligne de texte, un appui. Les lignes se suivent dans un même bloc. */
function LigneChoix({ libelle, onPress, separee }: { libelle: string; onPress: () => void; separee: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.ligne, separee ? styles.ligneSeparee : null, pressed ? styles.ligneAppuyee : null]}
    >
      <Text style={styles.ligneTexte}>{libelle}</Text>
    </Pressable>
  );
}

/** La pause de saisie après laquelle une modification d'une carte s'enregistre (sans bouton). */
const DELAI_ENREGISTREMENT_CARTE_MS = 700;

/**
 * Une commande en cours, modifiable sur place (le crayon) : sa livraison, le poids d'un animal au kilo, son paiement (à encaisser ou payée),
 * sa préparation (avec le choix des cabris), et sa suppression (la corbeille, après confirmation).
 */
function CarteCommande({
  commande: c,
  prixKilo,
  onEnregistrer,
  onSupprimer,
  onPreparer,
  enEdition,
  onModifier,
  onFermer,
}: {
  commande: Commande;
  prixKilo: (commande: Commande, ligne: LigneCommande) => number;
  onEnregistrer: (commande: Commande, modif: { livraison: string; paye: boolean; poids: number }) => Promise<boolean>;
  onSupprimer: (commande: Commande) => void;
  onPreparer: (commande: Commande) => void;
  /** Une seule carte à la fois en modification : c'est la page qui dit laquelle. */
  enEdition: boolean;
  onModifier: () => void;
  onFermer: () => void;
}) {
  const [livraison, setLivraison] = useState('');
  const [paye, setPaye] = useState(false);
  const [poids, setPoids] = useState('');
  const ligneKilo = c.lignes.find((l) => estLigneAuKilo(l.article));
  const poidsNombre = parseDecimal(poids);

  /**
   * La livraison et le poids s'enregistrent dès qu'ils changent, après une courte pause de saisie. Le paiement, lui, ne s'enregistre
   * qu'avec le bouton « Enregistrer » : tant qu'il n'est pas validé, la commande garde son ancien statut.
   */
  const signature = JSON.stringify([livraison, poidsNombre]);
  /** La signature (livraison, paiement, poids) de la dernière version enregistrée (null tant que la carte n'est pas ouverte). */
  const derniere = useRef<string | null>(null);
  /** Le paiement tel qu'il est enregistré (celui de la commande, tant qu'on n'a pas validé). */
  const payeEnregistre = useRef(false);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Les valeurs les plus récentes, lues par les minuteries et le démontage (sans relancer l'effet).
  const dernieres = useRef({ c, enEdition, livraison, paye, poidsNombre, onEnregistrer, onFermer });
  useEffect(() => {
    dernieres.current = { c, enEdition, livraison, paye, poidsNombre, onEnregistrer, onFermer };
  });

  /**
   * Écrit la modification si elle a changé depuis la dernière écriture. Le paiement n'est écrit que pour une validation (« Enregistrer ») ;
   * sinon, on garde celui qui est déjà enregistré. Rend false si l'écriture est refusée (un paiement sans poids ni animaux).
   */
  const sauver = async (validation = false): Promise<boolean> => {
    if (minuterie.current) {
      clearTimeout(minuterie.current);
      minuterie.current = null;
    }
    const {
      c: commande,
      livraison: liv,
      paye: payeSaisi,
      poidsNombre: poidsN,
      onEnregistrer: enregistrerCommande,
      onFermer: fermer,
    } = dernieres.current;
    const payeVise = validation ? payeSaisi : payeEnregistre.current;
    const sig = JSON.stringify([liv, payeVise, poidsN]);
    // Rien à écrire : carte jamais ouverte, ou modification déjà enregistrée.
    if (derniere.current === null || sig === derniere.current) return true;
    const ok = await enregistrerCommande(commande, { livraison: liv, paye: payeVise, poids: poidsN });
    if (ok) {
      derniere.current = sig;
      payeEnregistre.current = payeVise;
      // Une commande payée quitte la liste : la carte se ferme.
      if (payeVise) fermer();
    }
    return ok;
  };

  // Une modification de livraison ou de poids s'écrit après une courte pause de saisie, ou au démontage de la carte.
  useEffect(() => {
    if (!enEdition || derniere.current === null) return;
    minuterie.current = setTimeout(() => void sauver(), DELAI_ENREGISTREMENT_CARTE_MS);
    return () => {
      if (minuterie.current) clearTimeout(minuterie.current);
    };
  }, [signature, enEdition]);
  // Au démontage, une carte encore en modification écrit ce qui n'a pas encore été écrit (livraison, poids ; jamais le paiement seul).
  useEffect(
    () => () => {
      if (dernieres.current.enEdition) void sauver();
    },
    [],
  );

  const ouvrir = () => {
    const livraisonInitiale = c.livraisonPrevue ?? '';
    const poidsInitial = ligneKilo && ligneKilo.quantite > 0 ? String(ligneKilo.quantite).replace('.', ',') : '';
    const payeInitial = !c.enAttente;
    setLivraison(livraisonInitiale);
    setPaye(payeInitial);
    setPoids(poidsInitial);
    payeEnregistre.current = payeInitial;
    derniere.current = JSON.stringify([livraisonInitiale, payeInitial, parseDecimal(poidsInitial)]);
    onModifier();
  };

  const enregistrer = async () => {
    if (await sauver(true)) onFermer();
  };

  const supprimer = () =>
    Alert.alert(T.commandesSupprimerTitre, T.commandesSupprimerTexte, [
      { text: T.annuler, style: 'cancel' },
      { text: T.commandesSupprimer, style: 'destructive', onPress: () => onSupprimer(c) },
    ]);

  // Le total : celui du poids tapé pendant la modification, sinon celui de la commande.
  const total = enEdition
    ? c.lignes.reduce((somme, l) => somme + (l === ligneKilo ? poidsNombre * prixKilo(c, l) : l.quantite * l.prixUnitaire), 0)
    : totalCommande(c);

  return (
    <Card style={styles.demi}>
      <View style={styles.enteteCarte}>
        {enEdition ? (
          <Pressable accessibilityRole="button" accessibilityLabel={T.commandesSupprimer} onPress={supprimer} hitSlop={8}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        ) : (
          <View style={styles.boutonCache} />
        )}
        <Text style={[commonStyles.cardTitle, styles.centre, styles.enteteNom]}>{c.client}</Text>
        {enEdition ? (
          <Pressable accessibilityRole="button" accessibilityLabel={T.commandesEnregistrerModif} onPress={enregistrer} hitSlop={8}>
            <Ionicons name="save-outline" size={22} color={colors.primary} />
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={T.commandesModifier} onPress={ouvrir} hitSlop={8}>
            <Ionicons name="create-outline" size={22} color={colors.primary} />
          </Pressable>
        )}
      </View>

      {enEdition ? (
        <View style={styles.ligneChamp}>
          <Text style={commonStyles.lineSemiBold}>{T.commandesLivraisonCourt}</Text>
          <View style={styles.champDate}>
            <DateField value={livraison} onChange={setLivraison} />
          </View>
        </View>
      ) : c.livraisonPrevue ? (
        <Text style={[commonStyles.muted, styles.centre]}>{T.commandesLivraisonLe(formatDateFR(c.livraisonPrevue))}</Text>
      ) : null}

      {c.lignes.map((l) =>
        enEdition && l === ligneKilo ? (
          <View key={l.id} style={styles.ligneKilo}>
            <Text style={commonStyles.line}>{`${l.libelle} × ${l.nombre ?? 0} ·`}</Text>
            <View style={styles.champPoids}>
              <FormField value={poids} onChangeText={setPoids} keyboardType="decimal-pad" />
            </View>
            <Text style={commonStyles.line}>kg</Text>
          </View>
        ) : (
          <View key={l.id} style={styles.ligneAlerte}>
            <Text style={[commonStyles.line, styles.centre]}>{texteDeLigne(l)}</Text>
            {/* Un animal au kilo sans poids : un « ! » rappelle de le renseigner (la modification le permet). */}
            {estLigneAuKilo(l.article) && !(l.quantite > 0) ? (
              <>
                <BadgeAlerte />
                <Text style={styles.libelleAlerte}>{T.commandesPoidsManquant}</Text>
              </>
            ) : null}
          </View>
        ),
      )}

      {/* Le montant, et à côté la case « Payée » : elle n'apparaît qu'une fois le prix connu (le poids renseigné). */}
      {total > 0 ? (
        <View style={styles.montantPaye}>
          <Text style={commonStyles.line}>{formatMontant(total)}</Text>
          <Checkbox label={T.commandesPayee} value={enEdition ? paye : !c.enAttente} onChange={setPaye} disabled={!enEdition} />
        </View>
      ) : null}

      {/* Pour un animal au kilo, on (re)choisit les animaux (le bouton s'active avec le crayon) ; sinon, la commande se marque préparée. */}
      <Button
        label={
          ligneKilo
            ? `${T.commandesModifierAnimaux} (${(ligneKilo.animalIds ?? []).length})`
            : c.statut === STATUT_COMMANDE.PREPAREE
              ? T.commandesPreparee
              : T.commandesPreparer
        }
        onPress={() => onPreparer(c)}
        // Au kilo, hors modification, le bouton est désactivé : vert clair et plus pâle, sans changer de couleur au clic.
        disabled={!!ligneKilo && !enEdition}
        badge={!!ligneKilo && (ligneKilo.animalIds ?? []).length !== (ligneKilo.nombre ?? 0)}
        variant={ligneKilo ? 'secondary' : 'primary'}
        style={{ alignSelf: 'stretch' }}
      />
      {/* En modification, ce bouton enregistre et ferme la carte. */}
      {enEdition ? <Button label={T.commandesEnregistrerModif} onPress={enregistrer} style={{ alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}

/** Les pas de la commande : la liste des commandes en cours, puis le client, le produit, la quantité et la date de livraison, puis « enregistrée ». */
type Etape = 'liste' | 'client' | 'nouveauClient' | 'produit' | 'quantite' | 'livraison' | 'fait' | 'historique';

/** L'étape d'avant chaque étape de la commande ; la liste n'en a pas (la flèche de l'en-tête quitte alors l'écran). */
const ETAPE_PRECEDENTE: Partial<Record<Etape, Etape>> = {
  client: 'liste',
  nouveauClient: 'client',
  produit: 'client',
  quantite: 'produit',
  livraison: 'quantite',
  fait: 'liste',
  historique: 'liste',
};

/**
 * Les commandes, au plus simple, en mode normal : celles qui restent à encaisser (modifiables sur place), l'historique des commandes payées, et une
 * nouvelle commande en quelques appuis (client, produit, quantité, date de livraison). Le prix vient du tarif de la catégorie du client.
 */
export function CommandesSimple({ retourRef }: { retourRef?: MutableRefObject<() => boolean> } = {}) {
  const [etape, setEtape] = useState<Etape>('liste');
  const [archive, setArchive] = useState<ArchiveCommercial | null>(null);
  const [prixInventaire, setPrixInventaire] = useState<Record<string, number>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [produits, setProduits] = useState<ArticleAffiche[]>([]);
  const [client, setClient] = useState<Client | undefined>(undefined);
  const [produit, setProduit] = useState<ArticleAffiche | undefined>(undefined);
  const [quantite, setQuantite] = useState('');
  const [livraison, setLivraison] = useState(ajouterJours(todayISO(), JOURS_AVANT_LIVRAISON));
  /** Le mois affiché par le calendrier de la livraison (PWA). */
  const [moisLivraison, setMoisLivraison] = useState<MoisCalendrier>(() => moisDe(livraison));
  const [enCours, setEnCours] = useState(false);
  const [recherche, setRecherche] = useState('');
  /** La recherche de la liste des commandes en cours (client, date, poids, cabris, boucle de la mère). */
  const [rechercheListe, setRechercheListe] = useState('');
  const [nomNouveau, setNomNouveau] = useState('');
  /** Les animaux du cheptel et les animaux déjà vendus : ils servent à choisir les cabris d'une commande préparée. */
  const [animaux, setAnimaux] = useState<Chevre[]>([]);
  const [idsVendus, setIdsVendus] = useState<Set<string>>(new Set());
  /** La commande dont on choisit les animaux avant de la marquer préparée (la fenêtre s'ouvre quand elle n'est pas vide). */
  const [aPreparer, setAPreparer] = useState<Commande | null>(null);
  /** La seule commande modifiable sur place à la fois (son identifiant), ou aucune. */
  const [modifiee, setModifiee] = useState<string | null>(null);
  /** La commande payée ouverte dans l'historique (son détail), ou aucune. */
  const [detailPayee, setDetailPayee] = useState<Commande | null>(null);
  /** Les ventes en comptabilité : une commande payée se lit dans ses ventes (date, animaux, poids, prix). */
  const [ventes, setVentes] = useState<Vente[]>([]);

  /** Les clients des catégories retenues, dont le nom contient ce qu'on tape (sans tenir compte des majuscules). */
  const clientsProposes = clients.filter(
    (c) =>
      !!c.categorie &&
      CATEGORIES_CLIENT_COMMANDE.includes(c.categorie) &&
      nomComplet(c).toLowerCase().includes(recherche.trim().toLowerCase()),
  );

  /**
   * La flèche de retour de l'en-tête : dans une étape de la commande, elle revient à l'étape d'avant (et non à l'accueil) ;
   * à la liste, elle retourne false, et l'écran quitte les commandes.
   */
  useEffect(() => {
    if (!retourRef) return;
    retourRef.current = () => {
      // Le détail d'une commande payée se ferme d'abord, pour revenir à l'historique.
      if (detailPayee) {
        setDetailPayee(null);
        return true;
      }
      const precedente = ETAPE_PRECEDENTE[etape];
      if (!precedente) return false;
      setEtape(precedente);
      return true;
    };
  }, [etape, retourRef, detailPayee]);

  const charger = useCallback(() => {
    Promise.all([listClients(), lireArchiveStock(), lireArchiveCommercial(), listTousLesAnimauxDeLEspece(), listToutesVentes()])
      .then(([listeClients, stock, commercial, lesAnimaux, lesVentes]) => {
        setClients(listeClients);
        setPrixInventaire(stock.prix);
        setArchive(commercial);
        setAnimaux(lesAnimaux);
        setIdsVendus(new Set(lesVentes.flatMap((v) => idsDesAnimaux(v))));
        setVentes(lesVentes);
        // Les seuls produits proposés : le fromage frais, et les trois lignes de viande de la chèvre (cabris, chèvre dépecée, chèvre vivante).
        const fromageFrais = cleArticle(GENRE_ARTICLE.FROMAGE, TYPE_FROMAGE.FRAIS);
        setProduits([
          ...articlesDuGenre(GENRE_ARTICLE.FROMAGE, stock).filter((p) => p.cle === fromageFrais),
          ...articlesDuGenre(GENRE_ARTICLE.VIANDE, stock, TYPE_ANIMAL_ETABLISSEMENT.CHEVRES),
        ]);
      })
      .catch(() => undefined);
  }, []);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );

  // La liste : les commandes ouvertes qui ne sont pas encore payées. Une commande payée passe dans l'historique.
  const commandesEnCours = (archive?.commandes ?? [])
    .filter((c) => commandeOuverte(c) && !estPayee(c))
    .sort((a, b) => (a.livraisonPrevue ?? '').localeCompare(b.livraisonPrevue ?? ''));

  // L'historique : les commandes payées (ni annulées), les plus récentes d'abord.
  const commandesPayees = (archive?.commandes ?? [])
    .filter((c) => c.statut !== STATUT_COMMANDE.ANNULEE && estPayee(c))
    .sort((a, b) => b.date.localeCompare(a.date));

  const recommencer = () => {
    const livraisonParDefaut = ajouterJours(todayISO(), JOURS_AVANT_LIVRAISON);
    setClient(undefined);
    setProduit(undefined);
    setQuantite('');
    setLivraison(livraisonParDefaut);
    setMoisLivraison(moisDe(livraisonParDefaut));
    setRecherche('');
    setEtape('client');
  };

  /** La commande passe à « préparée » : elle reste dans la liste jusqu'à son paiement. */
  /**
   * Les cabris choisis pour une commande sont réservés pour elle, comme dans le mode avancé (la liste « À préparer » et le nombre d'animaux les
   * comptent ainsi) ; ceux qu'on retire sont libérés.
   */
  const reserverLesChoisis = async (commande: Commande, idsChoisis: string[]) => {
    const choisis = new Set(idsChoisis);
    for (const a of reservesDeLaCommande(animaux, commande.id)) {
      if (!choisis.has(a.id)) await saveChevre(liberer(a));
    }
    const reservation = { client: commande.client, clientId: commande.clientId, commandeId: commande.id, date: todayISO() };
    for (const a of animaux) {
      if (choisis.has(a.id) && a.reservation?.commandeId !== commande.id) await saveChevre(reserver(a, reservation));
    }
  };

  const enregistrerPreparee = async (commande: Commande, lignes: Commande['lignes']) => {
    try {
      // Les réservations et la commande forment un seul groupe à valider, comme la modification sur la carte.
      await dansUnGroupe(`commande:${commande.id}`, async () => {
        await reserverLesChoisis(
          commande,
          lignes.flatMap((l) => l.animalIds ?? []),
        );
        await enregistrerCommande({ ...commande, statut: STATUT_COMMANDE.PREPAREE, lignes });
      });
      await noterAEnvoyer();
      setAPreparer(null);
      charger();
    } catch (erreur) {
      Alert.alert(T.erreur, erreur instanceof Error ? erreur.message : String(erreur));
    }
  };

  /** Le prix d'un kilo pour cette commande : celui de l'inventaire, selon la catégorie du client (son tarif). */
  const prixKiloDe = (c: Commande, ligne: LigneCommande): number => {
    const client = clients.find((x) => x.id === c.clientId);
    return (
      prixDuTarif(ligne.article, client ? categorieDuClient(client) : undefined, archive?.tarifs ?? {}, prixInventaire) ??
      ligne.prixUnitaire
    );
  };

  /**
   * Enregistre une commande modifiée sur place : sa livraison, son poids (au kilo, au prix de l'inventaire) et son paiement. Marquée payée, elle écrit
   * ses ventes en comptabilité (les anciennes sont d'abord retirées) ; repassée « à encaisser », ses ventes sont retirées. Renvoie false si rien n'est écrit.
   */
  const enregistrerCarte = async (c: Commande, modif: { livraison: string; paye: boolean; poids: number }): Promise<boolean> => {
    const cible = c.lignes.find((l) => estLigneAuKilo(l.article));
    const lignes = c.lignes.map((l) => (l === cible ? { ...l, quantite: modif.poids, prixUnitaire: prixKiloDe(c, l) } : l));
    const aEnregistrer: Commande = { ...c, livraisonPrevue: modif.livraison || undefined, lignes };
    // Avant tout écrit : une commande payée a son poids et ses animaux.
    const manque = modif.paye ? manquePourPayer(aEnregistrer) : undefined;
    if (manque) {
      Alert.alert(T.erreur, manque);
      return false;
    }
    try {
      // Toutes les écritures de cette modification (ventes, animaux, stock, commande) forment un seul groupe : à valider, une seule carte.
      await dansUnGroupe(`commande:${c.id}`, async () => {
        let commande = await retirerVentesDeLaCommande(aEnregistrer);
        commande = modif.paye ? await encaisserCommande(commande, especeCourante()) : { ...commande, enAttente: true };
        await enregistrerCommande(commande);
      });
      await noterAEnvoyer();
      charger();
      return true;
    } catch (erreur) {
      Alert.alert(T.erreur, erreur instanceof Error ? erreur.message : String(erreur));
      return false;
    }
  };

  /** Supprime une commande : sa vente éventuelle est retirée, et ses animaux réservés redeviennent libres. */
  const supprimerCarte = async (c: Commande) => {
    try {
      for (const a of reservesDeLaCommande(animaux, c.id)) await saveChevre(liberer(a));
      await retirerVentesDeLaCommande(c);
      await supprimerCommande(c.id);
      await noterAEnvoyer();
      charger();
    } catch (erreur) {
      Alert.alert(T.erreur, erreur instanceof Error ? erreur.message : String(erreur));
    }
  };

  /** Une commande de cabris demande d'abord les animaux (comme en mode avancé) ; les autres passent tout de suite à « préparée ». */
  const marquerPreparee = (commande: Commande) => {
    if (commande.lignes.some((l) => estLigneAuKilo(l.article))) setAPreparer(commande);
    else void enregistrerPreparee(commande, commande.lignes);
  };

  /** Les animaux qu'une commande de cabris peut prendre : vivants ou à l'abattoir, non vendus, et libres (ou déjà réservés pour cette commande). */
  const cabrisPourLaCommande: Chevre[] = aPreparer
    ? disponiblesPourLaCommande(
        animaux.filter((a) => (a.statut === STATUT_CHEVRE.VIVANTE || a.statut === STATUT_CHEVRE.ABATTOIR) && !idsVendus.has(a.id)),
        aPreparer.id,
      )
    : [];

  /** Un nouveau client, en un nom : particulier, qui prend la vente à la ferme. Il est choisi tout de suite pour la commande. */
  const creerLeClient = async () => {
    const nom = nomNouveau.trim();
    if (!nom) return;
    setEnCours(true);
    try {
      const nouveau = await creerClient({ nom, categorie: CATEGORIE_CLIENT.PARTICULIER, circuit: CIRCUIT_VENTE.FERME });
      await noterAEnvoyer();
      setClients((courants) => [...courants, nouveau]);
      setClient(nouveau);
      setNomNouveau('');
      setEtape('produit');
    } catch (erreur) {
      Alert.alert(T.erreur, erreur instanceof Error ? erreur.message : String(erreur));
    } finally {
      setEnCours(false);
    }
  };

  const enregistrer = async () => {
    if (!client || !produit || !(Number(quantite) > 0)) return;
    setEnCours(true);
    try {
      const prix = prixDuTarif(produit.cle, categorieDuClient(client), archive?.tarifs ?? {}, prixInventaire) ?? 0;
      await enregistrerCommande({
        clientId: client.id,
        client: nomComplet(client),
        date: todayISO(),
        livraisonPrevue: livraison,
        statut: STATUT_COMMANDE.A_PREPARER,
        // Une commande neuve reste à encaisser (la liste) jusqu'à ce qu'on la marque payée.
        enAttente: true,
        lignes: [
          estLigneAuKilo(produit.cle)
            ? // Au kilo : on note d'abord le nombre d'animaux ; le poids (la quantité) s'ajoute ensuite, sur la carte.
              { id: generateId(), article: produit.cle, libelle: produit.libelle, quantite: 0, nombre: Number(quantite), prixUnitaire: prix }
            : { id: generateId(), article: produit.cle, libelle: produit.libelle, quantite: Number(quantite), prixUnitaire: prix },
        ],
      });
      await noterAEnvoyer();
      charger();
      setEtape('fait');
    } catch (erreur) {
      Alert.alert(T.erreur, erreur instanceof Error ? erreur.message : String(erreur));
    } finally {
      setEnCours(false);
    }
  };

  if (etape === 'client') {
    return (
      <ScrollView contentContainerStyle={styles.liste}>
        {/* Le titre à gauche, « Nouveau client » à droite sur la même ligne. */}
        <View style={styles.enteteLigne}>
          <Text style={[styles.titre, styles.enteteTitre]}>{T.commandesClient}</Text>
          <Button
            label={T.commandesNouveauClient}
            onPress={() => {
              setNomNouveau(recherche.trim());
              setEtape('nouveauClient');
            }}
            style={styles.boutonEntete}
          />
        </View>
        <FormField label={T.commandesRechercher} value={recherche} onChangeText={setRecherche} />
        {clients.length === 0 ? <Text style={[commonStyles.muted, styles.centre]}>{T.commandesPasDeClient}</Text> : null}
        <View style={styles.bloc}>
          {clientsProposes.map((c, i) => (
            <LigneChoix
              key={c.id}
              libelle={nomComplet(c)}
              separee={i > 0}
              onPress={() => {
                setClient(c);
                setEtape('produit');
              }}
            />
          ))}
        </View>
        <Button label={T.commandesRetour} variant="secondary" onPress={() => setEtape('liste')} style={styles.action} />
      </ScrollView>
    );
  }

  if (etape === 'nouveauClient') {
    return (
      <View style={styles.page}>
        <Text style={styles.titre}>{T.commandesNouveauClient}</Text>
        <View style={styles.pleine}>
          <FormField label={T.commandesNomClient} value={nomNouveau} onChangeText={setNomNouveau} />
        </View>
        <Button
          label={T.commandesEnregistrerClient}
          onPress={creerLeClient}
          loading={enCours}
          disabled={!nomNouveau.trim() || enCours}
          style={styles.action}
        />
        <Button label={T.commandesRetour} variant="secondary" onPress={() => setEtape('client')} style={styles.action} />
      </View>
    );
  }

  if (etape === 'produit') {
    return (
      <ScrollView contentContainerStyle={styles.liste}>
        <Text style={styles.titre}>{T.commandesProduit}</Text>
        <View style={styles.bloc}>
          {produits.map((p, i) => (
            <LigneChoix
              key={p.cle}
              libelle={p.libelle}
              separee={i > 0}
              onPress={() => {
                setProduit(p);
                setEtape('quantite');
              }}
            />
          ))}
        </View>
        <Button label={T.commandesRetour} variant="secondary" onPress={() => setEtape('client')} style={styles.action} />
      </ScrollView>
    );
  }

  if (etape === 'quantite') {
    return (
      <View style={styles.page}>
        <Text style={styles.titre}>{produit && estLigneAuKilo(produit.cle) ? T.commandesCombienAnimaux : T.commandesQuantite}</Text>
        <ClavierNumerique valeur={quantite} onChange={setQuantite} />
        {/* Le nombre tapé : centré, non modifiable à la main. */}
        <View style={[stylesRoles.affichageNumero, { minWidth: 160 }]} accessibilityLabel={`${T.commandesQuantite} ${quantite}`}>
          <Text style={stylesRoles.affichageNumeroTexte}>{quantite}</Text>
        </View>
        <Button
          label={T.commandesSuivant}
          onPress={() => setEtape('livraison')}
          disabled={!(Number(quantite) > 0)}
          style={styles.action}
        />
        <Button label={T.commandesRetour} variant="secondary" onPress={() => setEtape('produit')} style={styles.action} />
      </View>
    );
  }

  if (etape === 'livraison') {
    // Sur la PWA, la date se choisit sur un calendrier (sur le téléphone, le sélecteur de date du système fait ce rôle).
    // Le chiffre d'un jour compte les commandes en cours déjà prévues ce jour-là ; le jour choisi est plein.
    const marqueLivraison = (jour: string): MarqueJour => {
      if (jour === livraison) return { niveau: 'plein' };
      const prevues = commandesEnCours.filter((c) => c.livraisonPrevue === jour).length;
      return prevues > 0 ? { texte: String(prevues), niveau: 'partiel' } : {};
    };
    return (
      <View style={styles.page}>
        {Platform.OS === 'web' ? (
          <View style={styles.pleine}>
            <Text style={[commonStyles.lineSemiBold, styles.centre]}>{T.commandesLivraison}</Text>
            <CalendrierMois
              mois={moisLivraison}
              onChangerMois={setMoisLivraison}
              marque={marqueLivraison}
              onJour={setLivraison}
              legende={T.commandesCalendrierLegende}
            />
          </View>
        ) : (
          <View style={styles.pleine}>
            <DateField label={T.commandesLivraison} value={livraison} onChange={setLivraison} centre />
          </View>
        )}
        <Card>
          <Text style={[commonStyles.muted, styles.centre]}>
            {`${client ? nomComplet(client) : ''} · ${produit?.libelle ?? ''} × ${quantite}`}
          </Text>
        </Card>
        <Button
          label={T.commandesEnregistrer}
          onPress={enregistrer}
          loading={enCours}
          disabled={enCours}
          style={styles.action}
        />
        <Button label={T.commandesRetour} variant="secondary" onPress={() => setEtape('quantite')} style={styles.action} />
      </View>
    );
  }

  if (etape === 'historique') {
    // Une commande payée se lit dans ses ventes en comptabilité : la date, les animaux, le poids et le prix.
    const ventesDe = (c: Commande): Vente[] => ventes.filter((v) => c.venteIds?.includes(v.id));
    const prixDesVentes = new Map(ventes.map((v) => [v.id, v.prix ?? 0]));
    const dateDeVente = (c: Commande): string =>
      ventesDe(c)
        .map((v) => v.date)
        .sort()[0] ?? c.dateLivraison ?? c.livraisonPrevue ?? c.date;

    if (detailPayee) {
      const vendus = ventesDe(detailPayee).reduce((n, v) => n + idsDesAnimaux(v).length, 0);
      const poids = ventesDe(detailPayee).reduce((somme, v) => somme + (v.poidsKg ?? 0), 0);
      const prix = totalDuBon(detailPayee, prixDesVentes);
      return (
        <ScrollView contentContainerStyle={styles.liste}>
          <Card>
            <Text style={[commonStyles.cardTitle, styles.centre]}>{detailPayee.client}</Text>
            <Text style={[commonStyles.line, styles.centre]}>{`${T.commandesDateDeVente} : ${formatDateFR(dateDeVente(detailPayee))}`}</Text>
            {vendus > 0 ? <Text style={[commonStyles.line, styles.centre]}>{`${T.commandesNombreDeCabris} : ${vendus}`}</Text> : null}
            {poids > 0 ? <Text style={[commonStyles.line, styles.centre]}>{`${T.commandesPoidsKg} : ${poids} kg`}</Text> : null}
            {prix > 0 ? <Text style={[commonStyles.line, styles.centre]}>{`${T.commandesPrix} : ${formatMontant(prix)}`}</Text> : null}
          </Card>
          <Button label={T.commandesRetour} variant="secondary" onPress={() => setDetailPayee(null)} style={styles.action} />
        </ScrollView>
      );
    }

    return (
      <ScrollView contentContainerStyle={styles.liste}>
        <Text style={styles.titre}>{T.commandesHistorique}</Text>
        {commandesPayees.length === 0 ? <Text style={[commonStyles.muted, styles.centre]}>{T.commandesHistoriqueAucune}</Text> : null}
        {/* Une commande par ligne : le client, le prix, la date. Un appui ouvre son détail. */}
        <View style={styles.bloc}>
          {commandesPayees.map((c, i) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => setDetailPayee(c)}
              style={({ pressed }) => [styles.ligne, i > 0 ? styles.ligneSeparee : null, pressed ? styles.ligneAppuyee : null]}
            >
              <Text style={[commonStyles.line, styles.centre]}>
                {[
                  c.client,
                  totalDuBon(c, prixDesVentes) > 0 ? formatMontant(totalDuBon(c, prixDesVentes)) : null,
                  formatDateFR(dateDeVente(c)),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Pressable>
          ))}
        </View>
        <Button label={T.commandesRetour} variant="secondary" onPress={() => setEtape('liste')} style={styles.action} />
      </ScrollView>
    );
  }

  if (etape === 'fait') {
    return (
      <View style={styles.page}>
        <Text style={styles.titre}>{T.commandesFaite}</Text>
        <Button label={T.commandesTerminer} onPress={() => setEtape('liste')} style={styles.action} />
      </View>
    );
  }

  // La liste des commandes à encaisser, avec l'historique au-dessus.
  // Les commandes qui correspondent à la recherche (un mot tapé se trouve dans le client, la date, le poids, les cabris, la boucle de leur mère…).
  const animauxParId = new Map(animaux.map((a) => [a.id, a]));
  const commandesAffichees = commandesEnCours.filter((c) => correspondALaRecherche(c, rechercheListe, animauxParId));
  return (
    <ScrollView contentContainerStyle={[styles.liste, styles.listeSerree]}>
      {/* Les deux actions du haut, côte à côte, chacune la moitié de la largeur : historique (contour) et nouvelle commande (plein). */}
      <View style={styles.actionsDuHaut}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={T.commandesHistorique}
          onPress={() => setEtape('historique')}
          style={({ pressed }) => [styles.historique, pressed ? styles.historiqueAppuye : null]}
        >
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          <Text style={styles.historiqueTexte}>{T.commandesHistorique}</Text>
        </Pressable>
        <Button label={T.commandesNouvelle} onPress={recommencer} style={styles.moitie} />
      </View>
      <ChampRecherche value={rechercheListe} onChangeText={setRechercheListe} placeholder={T.commandesRechercherListe} />
      {/* Le résumé des commandes affichées (leur nombre, et les cabris commandés), sous la recherche. */}
      {commandesAffichees.length > 0 ? (
        <Text style={[commonStyles.lineSemiBold, styles.centre]}>
          {T.commandesResume(
            commandesAffichees.length,
            commandesAffichees.reduce(
              (total, c) => total + c.lignes.filter((l) => estLigneAuKilo(l.article)).reduce((t, l) => t + (l.nombre ?? 0), 0),
              0,
            ),
          )}
        </Text>
      ) : null}
      {commandesEnCours.length === 0 ? <Text style={[commonStyles.muted, styles.centre]}>{T.commandesAucune}</Text> : null}
      <View style={styles.grille}>
        {commandesAffichees.map((c) => (
          <CarteCommande
            key={c.id}
            commande={c}
            prixKilo={prixKiloDe}
            onEnregistrer={enregistrerCarte}
            onSupprimer={supprimerCarte}
            onPreparer={marquerPreparee}
            enEdition={modifiee === c.id}
            onModifier={() => setModifiee(c.id)}
            onFermer={() => setModifiee(null)}
          />
        ))}
      </View>
      {/* Les animaux d'une commande de cabris : désignés par leur boucle, comme en mode avancé ; valider marque la commande préparée. */}
      <SelectModalMultiple<string>
        key={`cabris-${aPreparer?.id ?? ''}`}
        visible={aPreparer !== null}
        titre={`${TEXTES.commercial.commande.bouclesTitre} (${aPreparer?.lignes.find((l) => estLigneAuKilo(l.article))?.nombre ?? 0})`}
        options={cabrisPourLaCommande.map((a) => ({ value: a.id, label: libelleChevreAvecDate(a) }))}
        initiales={aPreparer?.lignes.find((l) => estLigneAuKilo(l.article))?.animalIds ?? []}
        nombreExige={aPreparer?.lignes.find((l) => estLigneAuKilo(l.article))?.nombre || undefined}
        libelleValider={TEXTES.commercial.commande.validerChoix}
        onValider={(valeurs) => {
          if (!aPreparer) return;
          const cabri = aPreparer.lignes.find((l) => estLigneAuKilo(l.article));
          // Le nombre de la commande reste celui qui a été demandé : les animaux choisis doivent l'égaler (« ! » sinon).
          const lignes = aPreparer.lignes.map((l) => (l === cabri ? { ...l, animalIds: valeurs } : l));
          void enregistrerPreparee(aPreparer, lignes);
        }}
        onClose={() => setAPreparer(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  /** Une page de saisie : les blocs se suivent, centrés, avec de l'espace entre eux. */
  page: { flex: 1, gap: 20, alignItems: 'center' },
  /** Une liste qui défile : des lignes pleines largeur, espacées, centrées. */
  liste: { gap: 12, padding: 16, alignItems: 'stretch' },
  /** La liste des commandes en cours, resserrée sous le titre. */
  listeSerree: { paddingTop: 4 },
  titre: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  /** L'en-tête d'une carte : la corbeille ou un espace à gauche, le nom au centre, le crayon (ou l'enregistrement) à droite. */
  enteteCarte: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  enteteNom: { flex: 1 },
  boutonCache: { width: 22 },
  /** Une ligne au kilo en modification : « Cabris × 20 · [poids] kg ». */
  ligneKilo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  champPoids: { width: 110 },
  /** Un libellé et son champ sur la même ligne : « Livraison [date] ». */
  ligneChamp: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  champDate: { flex: 1 },
  /** Une ligne d'en-tête : le titre à gauche, un bouton à droite, sur la même ligne. */
  enteteLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  enteteTitre: { flexShrink: 1, textAlign: 'left' },
  boutonEntete: { alignSelf: 'auto', minWidth: 0 },
  centre: { textAlign: 'center' },
  /** Le montant, puis la case « Payée », sur la même ligne, centrés. */
  montantPaye: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 12 },
  /** Un élément qui prend toute la largeur de la page. */
  pleine: { alignSelf: 'stretch', gap: 8 },
  /** Les commandes en cours : deux par ligne, chacune prend la moitié de la largeur de la page. */
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  // Une carte fait au moins 260 px : une par ligne sur un téléphone, deux côte à côte sur une tablette.
  demi: { flexBasis: 260, flexGrow: 1, maxWidth: 420, gap: 8 },
  /** Un bouton d'action : centré, de largeur raisonnable (et non étiré sur toute la page). */
  action: { alignSelf: 'center', minWidth: 260 },
  /** Une ligne de commande avec son « ! » à côté, centrée. */
  ligneAlerte: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' },
  /** Le libellé à côté du « ! » : ce qui manque, en rouge. */
  libelleAlerte: { fontSize: 14, fontWeight: '700', color: colors.danger },
  /** Les deux actions du haut : une ligne, chacune la moitié de la largeur, de même hauteur (doigts gantés). */
  // Sur un téléphone étroit, les deux actions passent l'une sous l'autre ; côte à côte (chacune la moitié) quand la place le permet.
  actionsDuHaut: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'stretch', justifyContent: 'center', gap: 12 },
  moitie: { flexGrow: 1, flexBasis: 180, minHeight: 52 },
  /** Le bouton de l'historique : un contour, de la même hauteur que « Nouvelle commande », avec son icône. */
  historique: {
    flexGrow: 1,
    flexBasis: 180,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  historiqueAppuye: { opacity: 0.7 },
  historiqueTexte: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: colors.primary, textAlign: 'center' },
  /** Le bloc des choix : une seule carte, les lignes collées les unes aux autres, séparées par un trait. */
  bloc: {
    alignSelf: 'stretch',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  ligne: {
    alignSelf: 'stretch',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  ligneSeparee: { borderTopWidth: 1, borderTopColor: colors.border },
  ligneAppuyee: { opacity: 0.85 },
  ligneTexte: { fontSize: 16, fontWeight: '700', color: colors.primary, textAlign: 'center' },
});
