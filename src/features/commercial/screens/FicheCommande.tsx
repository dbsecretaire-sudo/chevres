import { useCallback, useState } from 'react';
import { useAdresseCourante } from '@/shared/hooks/useAdresseCourante';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/shared/theme/colors';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { Checkbox } from '@/shared/components/Checkbox';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { DateField } from '@/shared/components/DateField';
import { FormField } from '@/shared/components/FormField';
import { Screen } from '@/shared/components/Screen';
import { SectionForm } from '@/shared/components/SectionForm';
import { SelectField } from '@/shared/components/SelectField';
import { ChampCircuit } from '@/features/commercial/components/ChampCircuit';
import {
  annulerLivraison,
  prixDuTarif,
  totalCommande,
  totalLigne,
} from '@/features/commercial/services/commandes';
import { libererLotsReserves } from '@/features/commercial/services/reservations';
import { reserverLots } from '@/features/stock/services/lots';
import { exporterBonLivraisonPdf } from '@/features/commercial/services/bonLivraison';
import {
  enregistrerCommande,
  getCommande,
  lireArchiveCommercial,
  supprimerCommande,
} from '@/features/commercial/repository';
import type { ArchiveCommercial, Commande, LigneCommande } from '@/features/commercial/types';
import { listClients } from '@/features/clients/repository';
import type { Client } from '@/features/clients/types';
import { categorieDuClient, venteDeclareeParDefaut } from '@/features/clients/services/categorie';
import { lireArchiveStock } from '@/features/stock/repository';
import { listTousLesAnimauxDeLEspece, saveChevre } from '@/features/cheptel/repository/chevres';
import type { Chevre } from '@/features/cheptel/types';
import type { LotFromage } from '@/features/stock/types';
import { LigneChevre } from '@/features/cheptel/components/LigneChevre';
import { libelleChevreAvecDate } from '@/features/cheptel/utils/chevreLabel';
import {
  disponiblesPourLaCommande,
  liberer,
  reserver,
  reservesDeLaCommande,
} from '@/features/cheptel/services/reservations';
import { listToutesVentes } from '@/features/comptabilite/repository/ventes';
import type { Vente } from '@/features/comptabilite/types';
import { idsDesAnimaux } from '@/features/comptabilite/utils/ventes';
import { SelectModalMultiple } from '@/shared/components/SelectModalMultiple';
import { STATUT_CHEVRE } from '@/shared/constants/cheptel';
import { ROUTES } from '@/shared/constants/routes';
import { articlesDuGenre, roleDeLaViande, type ArticleAffiche } from '@/features/stock/services/stock';
import { useNiveauxStock } from '@/features/stock/hooks/useNiveauxStock';
import { ajouterMois } from '@/features/comptabilite/services/tresorerie';
import { ajouterJours } from '@/shared/utils/calendrier';
import { JOURS_AVANT_LIVRAISON, STATUT_COMMANDE, type StatutCommande } from '@/shared/constants/commercial';
import { GENRE_ARTICLE } from '@/shared/constants/stock';
import { especeCourante } from '@/shared/dictionnaire/animaux';
import { generateId } from '@/shared/utils/id';
import { commonStyles } from '@/shared/styles/commonStyles';
import { styles } from '@/shared/styles/commercial/Commercial.styles';
import { LABEL_STATUT_COMMANDE } from '@/shared/textes/libelles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR, formatMontant, todayISO } from '@/shared/utils/dates';
import { parseDecimal } from '@/shared/utils/nombres';
import { nomComplet } from '@/shared/utils/personne';
import { optionClient } from '@/features/contacts/services/optionsContacts';
import { retournerALaPageDAvant } from '@/shared/navigation/retourAvant';

const T = TEXTES.commercial.commande;

/** Un animal (cabri, animal sur pied, vivant) se vend au kilo : sa quantité est un poids total, à la décimale près. */
const auKiloDeLigne = (article: string): boolean => roleDeLaViande(article) !== undefined;
/** La quantité d'une ligne : un nombre de pièces (entier), ou un poids en kilos pour un animal. */
const quantiteDeLigne = (l: { article: string; quantite: string }): number =>
  auKiloDeLigne(l.article) ? parseDecimal(l.quantite) : Math.round(parseDecimal(l.quantite));

/** Une ligne en cours de saisie : les nombres restent du texte jusqu'à l'enregistrement. */
interface LigneSaisie {
  id: string;
  article: string;
  quantite: string;
  /** Le nombre de pièces réservées : informatif. */
  nombre: string;
  prix: string;
  /** Les lots réservés pour cette ligne (fromage, savon, plat…). */
  lotIds: string[];
  /** Les animaux de cette ligne, par leur boucle (un animal au kilo). */
  animalIds: string[];
}

const texte = (valeur: number): string => String(valeur).replace('.', ',');

/** Une commande : le client, les fromages (au tarif de sa catégorie), les dates, puis sa préparation, sa livraison et son bon. */
export default function FicheCommande() {
  const router = useRouter();
  /** L'adresse de cet écran : la fiche d'un animal ouverte d'ici y revient. */
  const retour = useAdresseCourante();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [existante, setExistante] = useState<Commande | undefined>();
  const [clients, setClients] = useState<Client[]>([]);
  const [fromages, setFromages] = useState<ArticleAffiche[]>([]);
  const [prixInventaire, setPrixInventaire] = useState<Record<string, number>>({});
  const [commercial, setCommercial] = useState<ArchiveCommercial | null>(null);
  const niveaux = useNiveauxStock();
  /** Les lots du stock : une ligne qui a des lots réservés les nomme (leurs numéros se communiquent à la facturation). */
  const [lotsDuStock, setLotsDuStock] = useState<LotFromage[]>([]);
  /** Les animaux de l'espèce et ceux déjà vendus : un bon de commande réserve des animaux sans boucle à vendre. */
  const [animaux, setAnimaux] = useState<Chevre[]>([]);
  const [idsVendus, setIdsVendus] = useState<Set<string>>(new Set());
  /** Les ventes : celles du bon gardent les animaux qu'il a vendus (leur réservation est levée à la vente). */
  const [ventesLues, setVentesLues] = useState<Vente[]>([]);
  /** La ligne dont la fenêtre est ouverte, et celle dont on choisit les lots ou les boucles. */
  const [ligneOuverte, setLigneOuverte] = useState<string | null>(null);
  const [choixLotsDe, setChoixLotsDe] = useState<string | null>(null);
  const [choixBouclesDe, setChoixBouclesDe] = useState<string | null>(null);

  const [clientId, setClientId] = useState('');
  const [clientLibre, setClientLibre] = useState('');
  const [date, setDate] = useState(todayISO());
  const [livraison, setLivraison] = useState(ajouterJours(todayISO(), JOURS_AVANT_LIVRAISON));
  const [circuit, setCircuit] = useState('');
  const [lignes, setLignes] = useState<LigneSaisie[]>([]);
  const [note, setNote] = useState('');
  const [numeroFacture, setNumeroFacture] = useState('');
  const [enAttente, setEnAttente] = useState(false);
  const [echeance, setEcheance] = useState('');
  const [statut, setStatut] = useState<StatutCommande>(STATUT_COMMANDE.A_PREPARER);
  const [erreur, setErreur] = useState('');
  const [confirmation, setConfirmation] = useState<'livrer' | 'defaire' | 'supprimer' | null>(null);

  const client = clients.find((c) => c.id === clientId);
  const categorieClient = client ? categorieDuClient(client) : undefined;
  const ouverte = statut === STATUT_COMMANDE.A_PREPARER || statut === STATUT_COMMANDE.PREPAREE;

  const prixPour = useCallback(
    (article: string, categorie: string | undefined, tarifs = commercial?.tarifs ?? {}) =>
      prixDuTarif(article, categorie, tarifs, prixInventaire),
    [commercial, prixInventaire],
  );

  useFocusEffect(
    useCallback(() => {
      Promise.all([
        listClients(),
        lireArchiveStock(),
        lireArchiveCommercial(),
        id ? getCommande(id) : Promise.resolve(undefined),
        listTousLesAnimauxDeLEspece(),
        listToutesVentes(),
      ]).then(([listeClients, stock, archive, commande, lesAnimaux, lesVentes]) => {
        setClients(listeClients);
        setAnimaux(lesAnimaux);
        setIdsVendus(new Set(lesVentes.flatMap((v) => idsDesAnimaux(v))));
        setVentesLues(lesVentes);
        // Les produits qu'on commande : les fromages, puis la viande (animaux du cheptel compris) et la charcuterie de l'inventaire.
        setFromages([
          ...articlesDuGenre(GENRE_ARTICLE.FROMAGE, stock),
          // La viande de l'espèce courante seulement (celle affichée en haut de l'écran).
          ...articlesDuGenre(GENRE_ARTICLE.VIANDE, stock, especeCourante()),
          ...articlesDuGenre(GENRE_ARTICLE.PLAT, stock),
          ...articlesDuGenre(GENRE_ARTICLE.SAVON, stock),
        ]);
        setPrixInventaire(stock.prix);
        setLotsDuStock(stock.lots ?? []);
        setCommercial(archive);
        if (commande) {
          setExistante(commande);
          setClientId(commande.clientId ?? '');
          setClientLibre(commande.clientId ? '' : commande.client);
          setDate(commande.date);
          setLivraison(commande.livraisonPrevue ?? '');
          setCircuit(commande.circuit ?? '');
          setLignes(
            commande.lignes.map((l) => ({
              id: l.id,
              article: l.article,
              quantite: texte(l.quantite),
              nombre: l.nombre !== undefined ? String(l.nombre) : '',
              prix: texte(l.prixUnitaire),
              lotIds: l.lotIds ?? [],
              animalIds: l.animalIds ?? [],
            })),
          );
          setNote(commande.note ?? '');
          setEnAttente(!!commande.enAttente);
          setEcheance(commande.echeance ?? '');
          setStatut(commande.statut);
        }
      });
    }, [id]),
  );

  const changerClient = (nouveau: string) => {
    const ancienneCategorie = categorieClient;
    const fiche = clients.find((c) => c.id === nouveau);
    const nouvelleCategorie = fiche ? categorieDuClient(fiche) : undefined;
    setClientId(nouveau);
    // Le circuit de vente privilégié du contact se prérempli.
    if (fiche?.circuit) setCircuit(fiche.circuit);
    // Les prix que l'utilisateur n'a pas modifiés suivent le tarif de la catégorie du nouveau client.
    setLignes((courantes) =>
      courantes.map((l) => {
        const ancien = prixPour(l.article, ancienneCategorie);
        if (ancien === undefined || parseDecimal(l.prix) !== ancien) return l;
        const nouveauPrix = prixPour(l.article, nouvelleCategorie);
        return nouveauPrix === undefined ? l : { ...l, prix: texte(nouveauPrix) };
      }),
    );
  };

  const ajouterLigne = () => {
    const premier = fromages[0];
    if (!premier) return;
    const prix = prixPour(premier.cle, categorieClient);
    setLignes((courantes) => [
      ...courantes,
      {
        id: generateId(),
        article: premier.cle,
        quantite: '1',
        nombre: '',
        prix: prix !== undefined ? texte(prix) : '',
        lotIds: [],
        animalIds: [],
      },
    ]);
  };

  const changerLigne = (idLigne: string, changement: Partial<LigneSaisie>) =>
    setLignes((courantes) => courantes.map((l) => (l.id === idLigne ? { ...l, ...changement } : l)));

  /** Un autre produit : les lots et les animaux choisis pour l'ancien ne vont plus. */
  const changerFromage = (idLigne: string, article: string) => {
    const prix = prixPour(article, categorieClient);
    changerLigne(idLigne, { article, prix: prix !== undefined ? texte(prix) : '', lotIds: [], animalIds: [] });
  };

  const lignesFinales = (): LigneCommande[] =>
    lignes
      .map((l) => ({
        id: l.id,
        article: l.article,
        libelle:
          fromages.find((f) => f.cle === l.article)?.libelle ??
          existante?.lignes.find((e) => e.id === l.id)?.libelle ??
          l.article,
        quantite: quantiteDeLigne(l),
        prixUnitaire: parseDecimal(l.prix) || 0,
        // Le nombre d'animaux n'existe que pour un animal au kilo.
        nombre: auKiloDeLigne(l.article) ? Math.round(parseDecimal(l.nombre)) || undefined : undefined,
        // Les lots et les animaux choisis restent attachés à la ligne.
        lotIds: l.lotIds.length ? l.lotIds : undefined,
        animalIds: l.animalIds.length ? l.animalIds : undefined,
      }))
      // Une ligne au kilo sans poids encore (le poids s'ajoute après la préparation) reste si elle a son nombre d'animaux.
      .filter((l) => l.quantite > 0 || (l.nombre ?? 0) > 0);

  const total = totalCommande({ lignes: lignesFinales() });
  const nomClient = client ? nomComplet(client) : clientLibre.trim();
  /** Un client qui souhaite que la vente soit déclarée : le numéro de la facture se renseigne. */
  const declaree = client ? venteDeclareeParDefaut(client) : false;

  const construire = (): Commande | undefined => {
    if (!nomClient) {
      setErreur(T.clientRequis);
      return undefined;
    }
    const finales = lignesFinales();
    if (finales.length === 0) {
      setErreur(T.lignesRequises);
      return undefined;
    }
    setErreur('');
    return {
      id: existante?.id ?? '',
      numero: existante?.numero ?? '',
      clientId: client?.id,
      client: nomClient,
      date,
      livraisonPrevue: livraison || undefined,
      circuit: circuit || undefined,
      statut,
      lignes: finales,
      note: note.trim() || undefined,
      dateLivraison: existante?.dateLivraison,
      venteIds: existante?.venteIds,
      lignesFacturees: existante?.lignesFacturees,
      enAttente: enAttente || undefined,
      echeance: enAttente && echeance ? echeance : undefined,
    };
  };

  /** Enregistre la commande (nouvelle ou modifiée) et la renvoie, avec son identifiant et son numéro. */
  /**
   * Les lots et les animaux choisis sur les lignes : ceux ajoutés se réservent pour le client, ceux retirés se libèrent.
   * Les réservations faites par « Réserver des animaux » ne sont pas touchées.
   */
  const synchroniserLesReservations = async (avant: LigneCommande[], apres: Commande) => {
    const lotsAvant = avant.flatMap((l) => l.lotIds ?? []);
    const lotsApres = apres.lignes.flatMap((l) => l.lotIds ?? []);
    const lotsLibres = lotsAvant.filter((id) => !lotsApres.includes(id));
    const lotsNouveaux = lotsApres.filter((id) => !lotsAvant.includes(id));
    if (lotsLibres.length > 0) await libererLotsReserves(lotsLibres);
    if (lotsNouveaux.length > 0) {
      await reserverLots(lotsNouveaux, { client: apres.client, clientId: apres.clientId, date: todayISO() });
    }
    const animauxAvant = avant.flatMap((l) => l.animalIds ?? []);
    const animauxApres = apres.lignes.flatMap((l) => l.animalIds ?? []);
    const libres = animaux.filter((x) => animauxAvant.includes(x.id) && !animauxApres.includes(x.id));
    const nouveaux = animaux.filter((x) => animauxApres.includes(x.id) && !animauxAvant.includes(x.id));
    for (const a of libres) await saveChevre(liberer(a));
    const reservation = { client: apres.client, clientId: apres.clientId, commandeId: apres.id, date: todayISO() };
    for (const a of nouveaux) await saveChevre(reserver(a, reservation));
    if (libres.length + nouveaux.length > 0) setAnimaux(await listTousLesAnimauxDeLEspece());
  };

  /** Enregistre la commande (nouvelle ou modifiée) et la renvoie, avec son identifiant et son numéro. */
  const enregistrer = async (aPartir?: Commande): Promise<Commande | undefined> => {
    const commande = aPartir ?? construire();
    if (!commande) return undefined;
    const { id: idCommande, numero, ...reste } = commande;
    const avant = existante?.lignes ?? [];
    const enregistree = await enregistrerCommande({ ...reste, id: idCommande || undefined, numero: numero || undefined });
    await synchroniserLesReservations(avant, enregistree);
    setExistante(enregistree);
    return enregistree;
  };

  const enregistrerEtQuitter = async () => {
    if (await enregistrer()) retournerALaPageDAvant(router);
  };

  const changerStatut = async (nouveau: StatutCommande) => {
    const commande = construire();
    if (!commande) return;
    // Une commande annulée ne réserve plus rien.
    if (nouveau === STATUT_COMMANDE.ANNULEE) await libererLesAnimaux();
    const enregistree = await enregistrer(
      nouveau === STATUT_COMMANDE.ANNULEE
        ? { ...commande, statut: nouveau, lignes: commande.lignes.map((l) => ({ ...l, lotIds: undefined, animalIds: undefined })) }
        : { ...commande, statut: nouveau },
    );
    if (enregistree) retournerALaPageDAvant(router);
  };

  const livrer = async () => {
    setConfirmation(null);
    const commande = construire();
    if (!commande) return;
    const enregistree = await enregistrer(commande);
    if (!enregistree) return;
    // La livraison se fait dans la facturation : la vente part de ce bon, avec son client, son circuit, son produit, son poids et ses animaux verrouillés
    // (les frais d'abattoir, eux, s'ajoutent et se refacturent au client).
    // Le numéro de facture saisi ici est celui de la facture de la livraison.
    const numero = numeroFacture.trim();
    const suite = numero ? `&numero=${encodeURIComponent(numero)}` : '';
    router.push(`${ROUTES.COMPTABILITE_NOUVELLE}?commande=${enregistree.id}${suite}` as never);
  };

  const defaire = async () => {
    setConfirmation(null);
    if (existante) await annulerLivraison(existante);
    retournerALaPageDAvant(router);
  };

  /** Les animaux réservés par ce bon de commande. */
  const reserves = existante ? reservesDeLaCommande(animaux, existante.id) : [];
  /** Les animaux et les lots réservés par cette commande redeviennent disponibles. */
  /** Les animaux que les ventes de ce bon ont vendus. */
  const animauxVendusDuBon = ventesLues
    .filter((v) => existante?.venteIds?.includes(v.id))
    .flatMap((v) => idsDesAnimaux(v))
    .map((id) => animaux.find((a) => a.id === id))
    .filter((a): a is Chevre => !!a);
  const libererLesAnimaux = async () => {
    for (const a of reserves) await saveChevre(liberer(a));
    await libererLotsReserves((existante?.lignes ?? []).flatMap((l) => l.lotIds ?? []));
  };

  const supprimer = async () => {
    setConfirmation(null);
    await libererLesAnimaux();
    if (existante) await supprimerCommande(existante.id);
    retournerALaPageDAvant(router);
  };

  const bon = async () => {
    const commande = construire();
    if (!commande) return;
    const enregistree = await enregistrer(commande);
    if (enregistree) await exporterBonLivraisonPdf(enregistree);
  };

  /** Les numéros des lots choisis pour une ligne de la commande. */
  const numerosDesLots = (idLigne: string): string[] => {
    const ids = lignes.find((l) => l.id === idLigne)?.lotIds ?? [];
    return ids.map((id) => lotsDuStock.find((lot) => lot.id === id)?.numero).filter((n): n is string => !!n);
  };
  /** Les lots qu'une ligne peut prendre : ceux de son produit, en stock, non vendus ni rappelés, et libres (ou déjà à elle). */
  const lotsPourLigne = (l: LigneSaisie): LotFromage[] =>
    lotsDuStock.filter(
      (lot) =>
        lot.article === l.article &&
        !lot.venteId &&
        !lot.dateRappel &&
        (!lot.reservation || l.lotIds.includes(lot.id)),
    );
  /** Les animaux qu'une ligne au kilo peut prendre : vivants ou à l'abattoir, non vendus, et libres (ou déjà réservés pour ce bon). */
  const animauxPourLigne: Chevre[] = disponiblesPourLaCommande(
    animaux.filter((a) => (a.statut === STATUT_CHEVRE.VIVANTE || a.statut === STATUT_CHEVRE.ABATTOIR) && !idsVendus.has(a.id)),
    existante?.id,
  );

  const optionsClients = [
    { value: '', label: T.clientPlaceholder },
    ...clients.map(optionClient),
  ];
  /** Le stock qu'il reste de chaque produit : dans la liste, et sous la ligne avec ce qui reste après la commande. */
  const enStock = (article: string): number => niveaux.get(article) ?? 0;
  // Les produits se choisissent par catégorie (fromages, viande, plats, savons) : la catégorie est celle du genre de l'article.
  const optionsFromages = fromages.map((f) => ({
    value: f.cle,
    label: `${f.libelle} (${T.enStock(enStock(f.cle))})`,
    groupe: T.categories[f.cle.split(':')[0]],
  }));

  /** Les boucles des animaux choisis pour une ligne (« sans boucle » pour un animal qui n'en a pas). */
  const bouclesDeLigne = (l: LigneSaisie): string[] =>
    animaux.filter((a) => l.animalIds.includes(a.id)).map((a) => a.numeroBoucle?.trim() || 'sans boucle');
  /** La ligne dont la fenêtre est ouverte, s'il y en a une. */
  const ligneEditee = lignes.find((l) => l.id === ligneOuverte);
  const ligneDesLots = lignes.find((l) => l.id === choixLotsDe);
  const ligneDesBoucles = lignes.find((l) => l.id === choixBouclesDe);

  return (
    <Screen>
      {existante ? (
        <Text style={commonStyles.lineBold}>
          {existante.numero} · {LABEL_STATUT_COMMANDE[statut]}
          {existante.dateLivraison
            ? ` · ${TEXTES.commercial.commande.livrer.livree(formatDateFR(existante.dateLivraison))}`
            : ''}
        </Text>
      ) : null}

      <SectionForm>
        <SelectField
          label={T.client}
          value={clientId}
          options={optionsClients}
          onChange={changerClient}
          searchable
        />
        {!clientId ? (
          <FormField
            label={T.clientLibre}
            aide={T.clientLibreAide}
            value={clientLibre}
            onChangeText={setClientLibre}
          />
        ) : null}
        <DateField label={T.date} value={date} onChange={setDate} />
        <DateField label={T.livraison} value={livraison} onChange={setLivraison} />
        <ChampCircuit value={circuit} onChange={setCircuit} />
      </SectionForm>

      <SectionForm titre={T.lignes}>
        {fromages.length === 0 ? <Text style={commonStyles.note}>{T.aucunFromage}</Text> : null}
        {/* Une ligne se touche pour la personnaliser : produit, nombre, quantité, prix, lots ou boucles. */}
        {lignes.map((l) => (
          <Pressable key={l.id} style={styles.carte} onPress={() => setLigneOuverte(l.id)} accessibilityRole="button">
            <Text style={commonStyles.lineSemiBold}>{fromages.find((f) => f.cle === l.article)?.libelle ?? l.article}</Text>
            {/* Les lots (suivi) ou les boucles (les animaux) choisis pour cette ligne. */}
            {auKiloDeLigne(l.article)
              ? bouclesDeLigne(l).length > 0 && <Text style={commonStyles.note}>{bouclesDeLigne(l).join(' · ')}</Text>
              : numerosDesLots(l.id).length > 0 && (
                  <Text style={commonStyles.note}>{T.lotsReserves(numerosDesLots(l.id).join(', '))}</Text>
                )}
            <View style={styles.ligneMontant}>
              <Text style={commonStyles.note}>
                {auKiloDeLigne(l.article) ? `${quantiteDeLigne(l)} kg` : `${quantiteDeLigne(l)} pièce${quantiteDeLigne(l) > 1 ? 's' : ''}`}
              </Text>
              <Text style={commonStyles.lineBold}>
                {formatMontant(
                  totalLigne({
                    quantite: quantiteDeLigne(l),
                    prixUnitaire: parseDecimal(l.prix),
                  }),
                )}
              </Text>
            </View>
          </Pressable>
        ))}
        <Button variant="secondary" label={T.ajouterLigne} onPress={ajouterLigne} />
        <Text style={commonStyles.lineBold}>{T.total(formatMontant(total))}</Text>

        {/* La fenêtre d'une ligne : son produit, ses lots ou ses boucles, ses quantités et son prix. */}
        <Modal visible={ligneEditee !== undefined} animationType="slide" onRequestClose={() => setLigneOuverte(null)}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {ligneEditee ? (
              <>
                <Text style={commonStyles.title}>{T.ligneTitre}</Text>
                <SelectField
                  label={T.fromage}
                  value={ligneEditee.article}
                  options={optionsFromages}
                  parCategories
                  onChange={(article) => changerFromage(ligneEditee.id, article)}
                />
                {auKiloDeLigne(ligneEditee.article) ? (
                  <>
                    {/* Les animaux choisis, un par ligne ; la croix en retire un (il redevient libre). */}
                    {animaux.filter((a) => ligneEditee.animalIds.includes(a.id)).length > 0 ? (
                      <Card style={commonStyles.gap6}>
                        {animaux
                          .filter((a) => ligneEditee.animalIds.includes(a.id))
                          .map((a) => (
                            <View key={a.id} style={commonStyles.rowBetweenTight}>
                              <Text style={commonStyles.line}>{libelleChevreAvecDate(a)}</Text>
                              <Pressable
                                hitSlop={8}
                                accessibilityLabel={TEXTES.commun.general.supprimer}
                                onPress={() =>
                                  changerLigne(ligneEditee.id, {
                                    animalIds: ligneEditee.animalIds.filter((id) => id !== a.id),
                                    nombre: String(ligneEditee.animalIds.length - 1),
                                  })
                                }
                              >
                                <Ionicons name="close-circle" size={22} color={colors.danger} />
                              </Pressable>
                            </View>
                          ))}
                      </Card>
                    ) : null}
                    <Button variant="secondary" label={T.choisirBoucles} onPress={() => setChoixBouclesDe(ligneEditee.id)} />
                  </>
                ) : (
                  <>
                    {/* Les lots choisis, un par ligne ; la croix en retire un (il redevient libre). */}
                    {lotsDuStock.filter((lot) => ligneEditee.lotIds.includes(lot.id)).length > 0 ? (
                      <Card style={commonStyles.gap6}>
                        {lotsDuStock
                          .filter((lot) => ligneEditee.lotIds.includes(lot.id))
                          .map((lot) => (
                            <View key={lot.id} style={commonStyles.rowBetweenTight}>
                              <Text style={commonStyles.line}>{`${lot.numero} · ${formatDateFR(lot.dateFabrication)}`}</Text>
                              <Pressable
                                hitSlop={8}
                                accessibilityLabel={TEXTES.commun.general.supprimer}
                                onPress={() =>
                                  changerLigne(ligneEditee.id, {
                                    lotIds: ligneEditee.lotIds.filter((id) => id !== lot.id),
                                    quantite: String(ligneEditee.lotIds.length - 1),
                                  })
                                }
                              >
                                <Ionicons name="close-circle" size={22} color={colors.danger} />
                              </Pressable>
                            </View>
                          ))}
                      </Card>
                    ) : null}
                    <Button variant="secondary" label={T.choisirLots} onPress={() => setChoixLotsDe(ligneEditee.id)} />
                    {/* Ce qui reste en stock de ce produit (en pièces), et ce qu'il en restera une fois la commande livrée. */}
                    <Text style={commonStyles.note}>
                      {T.resteEnStock(
                        enStock(ligneEditee.article),
                        enStock(ligneEditee.article) - Math.round(parseDecimal(ligneEditee.quantite)),
                      )}
                    </Text>
                  </>
                )}
                <View style={styles.champsLigne}>
                  {/* Le nombre d'animaux, distinct de leur poids : seulement pour un animal au kilo (pour un produit, la quantité donne déjà les pièces). */}
                  {auKiloDeLigne(ligneEditee.article) ? (
                    <View style={styles.champLigne}>
                      <FormField
                        label={T.nombreAnimaux}
                        value={ligneEditee.nombre}
                        onChangeText={(nombre) => changerLigne(ligneEditee.id, { nombre })}
                        keyboardType="number-pad"
                      />
                    </View>
                  ) : null}
                  <View style={styles.champLigne}>
                    <FormField
                      label={auKiloDeLigne(ligneEditee.article) ? T.quantiteKg : T.quantite}
                      value={ligneEditee.quantite}
                      onChangeText={(quantite) => changerLigne(ligneEditee.id, { quantite })}
                      // Des lots choisis : leur nombre fait la quantité.
                      editable={ligneEditee.lotIds.length === 0}
                      keyboardType={auKiloDeLigne(ligneEditee.article) ? 'decimal-pad' : 'number-pad'}
                    />
                  </View>
                  <View style={styles.champLigne}>
                    <FormField
                      label={auKiloDeLigne(ligneEditee.article) ? T.prixKg : T.prix}
                      value={ligneEditee.prix}
                      onChangeText={(prix) => changerLigne(ligneEditee.id, { prix })}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>
                <View style={styles.ligneMontant}>
                  <Text style={commonStyles.lineBold}>
                    {formatMontant(
                      totalLigne({ quantite: quantiteDeLigne(ligneEditee), prixUnitaire: parseDecimal(ligneEditee.prix) }),
                    )}
                  </Text>
                  <Button
                    variant="secondary"
                    label={TEXTES.commun.general.supprimer}
                    onPress={() => {
                      setLignes((courantes) => courantes.filter((c) => c.id !== ligneEditee.id));
                      setLigneOuverte(null);
                    }}
                  />
                </View>
              </>
            ) : null}
            <Button label={T.ok} onPress={() => setLigneOuverte(null)} />
          </ScrollView>
        </Modal>

        {/* Les lots d'un produit, à réserver pour cette ligne (autant que sa quantité). */}
        <SelectModalMultiple<string>
          key={`lots-${choixLotsDe ?? ''}`}
          visible={ligneDesLots !== undefined}
          titre={T.lotsTitre}
          options={
            ligneDesLots
              ? lotsPourLigne(ligneDesLots).map((lot) => ({
                  value: lot.id,
                  label: `${lot.numero} · ${formatDateFR(lot.dateFabrication)}`,
                }))
              : []
          }
          initiales={ligneDesLots?.lotIds ?? []}
          libelleValider={T.validerChoix}
          onValider={(valeurs) => {
            if (choixLotsDe) changerLigne(choixLotsDe, { lotIds: valeurs, quantite: String(valeurs.length) });
            setChoixLotsDe(null);
          }}
          onClose={() => setChoixLotsDe(null)}
        />

        {/* Les animaux d'une ligne au kilo, désignés par leur boucle (réservés pour ce bon). */}
        <SelectModalMultiple<string>
          key={`boucles-${choixBouclesDe ?? ''}`}
          visible={ligneDesBoucles !== undefined}
          titre={T.bouclesTitre}
          options={animauxPourLigne.map((a) => ({ value: a.id, label: libelleChevreAvecDate(a) }))}
          initiales={ligneDesBoucles?.animalIds ?? []}
          libelleValider={T.validerChoix}
          onValider={(valeurs) => {
            if (choixBouclesDe) changerLigne(choixBouclesDe, { animalIds: valeurs, nombre: String(valeurs.length) });
            setChoixBouclesDe(null);
          }}
          onClose={() => setChoixBouclesDe(null)}
        />
      </SectionForm>

      {/* Les animaux que ce bon a déjà vendus (par ses ventes) : ils restent référencés dans la commande. */}
      {animauxVendusDuBon.length > 0 ? (
        <SectionForm titre={TEXTES.cheptel.reservation.vendusDuBon}>
          {animauxVendusDuBon.map((a) => (
            <LigneChevre key={a.id} chevre={a} onPress={() => router.push(ROUTES.ficheChevreDepuis(a.id, retour))} />
          ))}
        </SectionForm>
      ) : null}


      <SectionForm>
        <FormField
          label={T.note}
          value={note}
          onChangeText={setNote}
          placeholder={T.notePlaceholder}
          multiline
        />
        {declaree && ouverte ? (
          <FormField
            label={T.numeroFacture}
            aide={T.numeroFactureAide}
            value={numeroFacture}
            onChangeText={setNumeroFacture}
          />
        ) : null}
        <Checkbox
          label={T.pasEncaissee}
          value={enAttente}
          onChange={(attente) => {
            setEnAttente(attente);
            if (attente && !echeance) setEcheance(ajouterMois(todayISO(), 1));
          }}
        />
        {enAttente ? (
          <DateField
            label={TEXTES.comptabilite.tresorerie.paiement.echeance}
            value={echeance}
            onChange={setEcheance}
          />
        ) : null}
      </SectionForm>

      {erreur ? <Text style={styles.alerte}>{erreur}</Text> : null}

      <View style={styles.actions}>
        {ouverte ? <Button label={T.enregistrer} onPress={enregistrerEtQuitter} /> : null}
        {existante && statut === STATUT_COMMANDE.A_PREPARER ? (
          <Button
            variant="secondary"
            label={T.actions.preparer}
            onPress={() => changerStatut(STATUT_COMMANDE.PREPAREE)}
          />
        ) : null}
        {existante && ouverte ? (
          <Button label={T.actions.livrer} onPress={() => setConfirmation('livrer')} />
        ) : null}
        {existante && statut === STATUT_COMMANDE.LIVREE ? (
          <Button variant="secondary" label={T.actions.defaire} onPress={() => setConfirmation('defaire')} />
        ) : null}
        {existante && ouverte ? (
          <Button
            variant="secondary"
            label={T.actions.annuler}
            onPress={() => changerStatut(STATUT_COMMANDE.ANNULEE)}
          />
        ) : null}
        {existante && statut === STATUT_COMMANDE.ANNULEE ? (
          <Button
            variant="secondary"
            label={T.actions.rouvrir}
            onPress={() => changerStatut(STATUT_COMMANDE.A_PREPARER)}
          />
        ) : null}
        {existante ? <Button variant="secondary" label={T.actions.bon} onPress={bon} /> : null}
        {existante ? (
          <Button variant="danger" label={T.supprimer} onPress={() => setConfirmation('supprimer')} />
        ) : null}
      </View>

      <ConfirmModal
        visible={confirmation === 'livrer'}
        title={T.livrer.titre}
        message={T.livrer.message(lignesFinales().length, formatMontant(total))}
        confirmLabel={T.livrer.confirmer}
        onCancel={() => setConfirmation(null)}
        onConfirm={livrer}
      />
      <ConfirmModal
        visible={confirmation === 'defaire'}
        title={T.defaire.titre}
        message={T.defaire.message}
        confirmLabel={T.defaire.confirmer}
        onCancel={() => setConfirmation(null)}
        onConfirm={defaire}
      />
      <ConfirmModal
        visible={confirmation === 'supprimer'}
        title={T.supprimerTitre}
        message={T.supprimerMessage}
        confirmLabel={TEXTES.commun.general.supprimer}
        onCancel={() => setConfirmation(null)}
        onConfirm={supprimer}
      />
    </Screen>
  );
}
