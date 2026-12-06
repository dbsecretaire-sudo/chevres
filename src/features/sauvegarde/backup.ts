import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { noterSauvegarde } from '@/features/sauvegarde/derniereSauvegarde';
import * as DocumentPicker from 'expo-document-picker';
import { CATEGORIES_STOCKAGE } from '@/shared/constants/csv';
import { getYears, loadYear, saveYear, reindexYear } from '@/shared/storage/localStore';
import { getSettings, updateSettings, type InfosExploitation } from '@/features/settings/settings';
import { listFournisseurs, remplacerTousFournisseurs } from '@/features/fournisseurs/repository';
import { listClients, remplacerTousClients } from '@/features/clients/repository';
import {
  listDocumentsIdentification,
  remplacerTousDocumentsIdentification,
} from '@/features/identification/repository';
import type { DocumentIdentification } from '@/features/identification/types';
import {
  choixLu,
  enregistrerChoixPartenaires,
  lireChoixPartenaires,
  type ChoixPartenaires,
} from '@/features/exploitation/repository/partenaires';
import {
  listConventions,
  listParcellesExploitant,
  remplacerConventionsEtParcelles,
} from '@/features/exploitation/repository/conventions';
import type { ConventionFonciere, ParcelleCadastrale } from '@/features/exploitation/types';
import { lireArchiveDossiers, remplacerArchiveDossiers } from '@/features/dossiers/repository';
import type { ArchiveDossiers } from '@/features/dossiers/types';
import { synchroniserPoseBoucles } from '@/features/stock/services/boucles';
import {
  lireArchiveCommercial,
  normaliserArchiveCommercial,
  remplacerArchiveCommercial,
} from '@/features/commercial/repository';
import type { ArchiveCommercial } from '@/features/commercial/types';
import type { DocumentGenere } from '@/features/bibliotheque/types';
import { lireBibliotheque, normaliserBibliotheque, remplacerBibliotheque } from '@/features/bibliotheque/repository';
import { lireArchiveStock, normaliserArchiveStock, remplacerArchiveStock } from '@/features/stock/repository';
import type { ArchiveStock } from '@/features/stock/types';
import { lireArchiveEspeces, remplacerArchiveEspeces } from '@/features/especes/repository';
import type { ArchiveEspeces } from '@/features/especes/types';
import { toutesLesPieces } from '@/features/fichiers/services/inventaire';
import { rafraichirImages } from '@/features/stock/hooks/useImageDeLArticle';
import {
  ecrirePieceBase64,
  lirePieceBase64,
  pieceExiste,
  piecesDisponibles,
} from '@/features/fichiers/services/pieces';
import type { PieceJointe } from '@/features/fichiers/types';
import {
  appliquerProfilEtablissementActif,
  choisirEtablissementActif,
  creerEtablissement,
  getIdEtablissementActif,
  listEtablissements,
  profilEtablissementActif,
  type ProfilEtablissement,
} from '@/features/etablissements/repository';
import {
  estSauvegardeComplete,
  etablissementDeLEntree,
  sommeDesCompteurs,
  type EntreeDeSauvegardeComplete,
  type SauvegardeComplete,
} from '@/features/sauvegarde/formatSauvegarde';
import {
  listComptesPcg,
  remplacerTousComptesPcg,
  type CompteComptableEnregistre,
} from '@/features/comptes-pcg/repository';
import type { Categorie, RecordMap } from '@/shared/storage/types';
import type { Client } from '@/features/clients/types';
import type { Fournisseur } from '@/features/fournisseurs/types';
import { CATEGORIE_STOCKAGE } from '@/shared/constants/stockage';
import {
  VERSION_SAUVEGARDE,
  EXTENSION_SAUVEGARDE,
  NOM_FICHIER_SAUVEGARDE,
} from '@/shared/constants/export';
import { TEXTES } from '@/shared/textes';

/** La taille maximale du texte des pièces dans un même fichier de sauvegarde (en caractères). */
const TAILLE_MAX_FICHIER_PIECES = 20000000;

/** Un fichier joint dans la sauvegarde : sa fiche et son contenu en base64. */
interface PieceSauvegardee {
  piece: PieceJointe;
  base64: string;
}

interface FichierSauvegarde {
  version: number;
  exporteLe: string;
  donnees: Partial<Record<Categorie, Record<string, unknown[]>>>;
  fournisseurs: Fournisseur[];
  clients?: Client[];
  /** Les documents d'identification et d'installation de l'exploitation (absent des anciennes sauvegardes). */
  identification?: DocumentIdentification[];
  /** Les catégories de tiers ajoutées aux partenaires ou retirées (absent des anciennes sauvegardes). */
  partenaires?: ChoixPartenaires;
  /** Les conventions avec les propriétaires, et les parcelles qui appartiennent à l'exploitant (absentes des anciennes sauvegardes). */
  conventions?: ConventionFonciere[];
  parcellesExploitant?: ParcelleCadastrale[];
  /** Sous-dossiers et contenus de l'explorateur de dossiers (absent des anciennes sauvegardes). */
  dossiers?: ArchiveDossiers;
  /** Commandes des clients et tarifs par catégorie de client (absent des anciennes sauvegardes). */
  commercial?: ArchiveCommercial;
  /** Les documents générés (la bibliothèque) : leurs fichiers sont dans les pièces (absent des anciennes sauvegardes). */
  bibliotheque?: DocumentGenere[];
  /** Stock de la fromagerie (absent des anciennes sauvegardes). */
  stock?: ArchiveStock;
  /** Fichiers joints des contenus et des trades (absent des anciennes sauvegardes). */
  pieces?: PieceSauvegardee[];
  comptesPcg?: CompteComptableEnregistre[];
  exploitation?: InfosExploitation;
  /** Espèces et activités de l'établissement (absent des anciennes sauvegardes). */
  etablissement?: ProfilEtablissement;
  /** Les espèces ajoutées ou modifiées, communes à tous les établissements (absent des anciennes sauvegardes). */
  especes?: ArchiveEspeces;
}

/**
 * Sauvegarde locale complète (toutes années, toutes catégories, fournisseurs, informations
 * d'exploitation) en un seul fichier JSON, à conserver hors de l'appareil (mail, stockage,
 * autre appli) — sert à tout restaurer après une réinstallation, indépendamment de Google Drive.
 */
/** Le jeu de données de l'établissement actif, tel que le fichier de sauvegarde le range. */
async function construireSauvegarde(): Promise<FichierSauvegarde> {
  const donnees: Partial<Record<Categorie, Record<string, unknown[]>>> = {};
  for (const categorie of CATEGORIES_STOCKAGE) {
    const annees = await getYears(categorie);
    const parAnnee: Record<string, unknown[]> = {};
    for (const annee of annees) {
      parAnnee[String(annee)] = await loadYear(categorie, annee);
    }
    donnees[categorie] = parAnnee;
  }

  const [
    fournisseurs,
    clients,
    dossiers,
    commercial,
    stock,
    comptesPcg,
    settings,
    etablissement,
    especes,
  ] = await Promise.all([
    listFournisseurs(),
    listClients(),
    lireArchiveDossiers(),
    lireArchiveCommercial(),
    lireArchiveStock(),
    listComptesPcg(),
    getSettings(),
    profilEtablissementActif(),
    lireArchiveEspeces(),
  ]);
  const identification = await listDocumentsIdentification();
  const partenaires = await lireChoixPartenaires();
  const conventions = await listConventions();
  const parcellesExploitant = await listParcellesExploitant();


  const sauvegarde: FichierSauvegarde = {
    version: VERSION_SAUVEGARDE,
    exporteLe: new Date().toISOString(),
    donnees,
    fournisseurs,
    clients,
    identification,
    partenaires,
    conventions,
    parcellesExploitant,
    dossiers,
    commercial,
    bibliotheque: await lireBibliotheque(),
    stock,
    comptesPcg,
    exploitation: settings.exploitation,
    etablissement,
    especes,
  };

  return sauvegarde;
}

/**
 * Ce que le fichier contient : le jeu de données de l'établissement actif quand il n'y en a qu'un (l'ancien format), sinon celui de chacun, dans une sauvegarde
 * complète. L'établissement ouvert au départ est rétabli à la fin.
 */
async function sauvegardeDeTousLesEtablissements(): Promise<FichierSauvegarde | SauvegardeComplete<FichierSauvegarde>> {
  const etablissements = await listEtablissements();
  if (etablissements.length <= 1) return construireSauvegarde();
  const depart = getIdEtablissementActif();
  const entrees: EntreeDeSauvegardeComplete<FichierSauvegarde>[] = [];
  try {
    for (const e of etablissements) {
      await choisirEtablissementActif(e.id);
      entrees.push({ id: e.id, nom: e.nom, animaux: e.animaux, sauvegarde: await construireSauvegarde() });
    }
  } finally {
    await choisirEtablissementActif(depart);
  }
  return { version: VERSION_SAUVEGARDE, exporteLe: new Date().toISOString(), etablissements: entrees };
}

/** La sauvegarde complète, sans rien enregistrer ni partager : c'est ce que la synchronisation envoie au serveur. */
export function construireSauvegardeComplete(): Promise<FichierSauvegarde | SauvegardeComplete<FichierSauvegarde>> {
  return sauvegardeDeTousLesEtablissements();
}

/** Restaure une sauvegarde reçue du serveur, complète ou d'un seul établissement (sans passer par le sélecteur de fichiers). */
export function restaurerSauvegarde(lue: unknown): Promise<ResultatImport> {
  if (estSauvegardeComplete(lue)) return importerSauvegardeComplete(lue as SauvegardeComplete<FichierSauvegarde>);
  const sauvegarde = lue as FichierSauvegarde;
  if (!sauvegarde || typeof sauvegarde !== 'object' || !sauvegarde.donnees) {
    throw new Error(TEXTES.sauvegarde.backup.ceFichierNEstPasUne);
  }
  return appliquerSauvegarde(sauvegarde);
}

export async function exporterSauvegardeLocale(): Promise<void> {
  const date = new Date().toISOString().slice(0, 10);
  const dossier = FileSystem.cacheDirectory ?? '';
  // Les données d'abord, dans leur fichier.
  const sauvegarde = await sauvegardeDeTousLesEtablissements();
  const fichiers: string[] = [];
  const fichierDonnees = `${dossier}${NOM_FICHIER_SAUVEGARDE}_${date}.${EXTENSION_SAUVEGARDE}`;
  await FileSystem.writeAsStringAsync(fichierDonnees, JSON.stringify(sauvegarde), { encoding: FileSystem.EncodingType.UTF8 });
  fichiers.push(fichierDonnees);

  // Puis les pièces jointes, en plusieurs fichiers : un seul texte aurait dépassé la taille qu'accepte l'appareil.
  let lot: PieceSauvegardee[] = [];
  let taille = 0;
  let numero = 0;
  const ecrireLot = async () => {
    if (lot.length === 0) return;
    numero += 1;
    const fichier = `${dossier}${NOM_FICHIER_SAUVEGARDE}_pieces_${numero}_${date}.${EXTENSION_SAUVEGARDE}`;
    await FileSystem.writeAsStringAsync(fichier, JSON.stringify({ version: VERSION_SAUVEGARDE, pieces: lot }), {
      encoding: FileSystem.EncodingType.UTF8,
    });
    fichiers.push(fichier);
    lot = [];
    taille = 0;
  };
  if (piecesDisponibles()) {
    for (const piece of await toutesLesPieces()) {
      if (!(await pieceExiste(piece))) continue;
      const base64 = await lirePieceBase64(piece);
      if (lot.length > 0 && taille + base64.length > TAILLE_MAX_FICHIER_PIECES) await ecrireLot();
      lot.push({ piece, base64 });
      taille += base64.length;
    }
  }
  await ecrireLot();

  // Chaque fichier se partage à part : le premier est celui des données.
  const disponible = await Sharing.isAvailableAsync();
  if (disponible) {
    for (const fichier of fichiers) {
      await Sharing.shareAsync(fichier, { mimeType: 'application/json', dialogTitle: TEXTES.sauvegarde.backup.sauvegardeTroupeauChevres });
    }
  }
  await noterSauvegarde();
}

export interface ResultatImport {
  /** L'utilisateur a annulé la sélection du fichier. */
  annule: boolean;
  animaux: number;
  fournisseurs: number;
  clients: number;
  comptesPcg: number;
  /** Contenus des dossiers des contacts. */
  contenus: number;
  /** Jeux de données (années, listes, fichiers joints) réellement remplacés par ceux de la sauvegarde. */
  misAJour: number;
  /** Jeux de données déjà identiques à ceux de la sauvegarde, laissés tels quels. */
  inchanges: number;
}

/**
 * Lit le texte du fichier choisi. Sur Android, la copie dans le cache faite par le sélecteur est parfois illisible pour
 * `FileSystem` (fichier venant d'un service en ligne, droits du fournisseur) : on retente alors par une lecture directe de l'URI.
 */
async function lireFichierChoisi(uri: string): Promise<string> {
  try {
    return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
  } catch (erreur) {
    try {
      return await (await fetch(uri)).text();
    } catch {
      throw erreur;
    }
  }
}

/**
 * Restaure une sauvegarde locale : le fichier des données, et les fichiers des pièces (un ou plusieurs), choisis ensemble.
 * Les données remplacent celles de l'appareil ; les pièces s'ajoutent (une pièce déjà là ne se réécrit pas).
 */
export async function importerSauvegardeLocale(): Promise<ResultatImport> {
  // Tous les types sont proposés : selon l'application d'où vient le fichier (Drive, messagerie, gestionnaire de fichiers), un
  // .json est annoncé « application/octet-stream » et serait grisé avec un filtre strict.
  const choix = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: true });
  if (choix.canceled)
    return {
      annule: true,
      animaux: 0,
      fournisseurs: 0,
      clients: 0,
      comptesPcg: 0,
      contenus: 0,
      misAJour: 0,
      inchanges: 0,
    };

  let donnees: unknown;
  const lotsDePieces: PieceSauvegardee[][] = [];
  for (const fichier of choix.assets) {
    const contenu = await lireFichierChoisi(fichier.uri);
    let lu: unknown;
    try {
      lu = JSON.parse(contenu);
    } catch {
      throw new Error(TEXTES.sauvegarde.backup.ceFichierNEstPas);
    }
    const estDesPieces =
      !!lu && typeof lu === 'object' && Array.isArray((lu as { pieces?: unknown }).pieces) && !('donnees' in lu) && !('etablissements' in lu);
    if (estDesPieces) {
      lotsDePieces.push((lu as { pieces: PieceSauvegardee[] }).pieces);
    } else {
      if (donnees !== undefined) throw new Error(TEXTES.sauvegarde.backup.ceFichierNEstPasUne);
      donnees = lu;
    }
  }
  if (donnees === undefined) throw new Error(TEXTES.sauvegarde.backup.ceFichierNEstPasUne);

  const resultat = await restaurerSauvegarde(donnees);
  for (const pieces of lotsDePieces) {
    const { misAJour, inchanges } = await ecrirePiecesSauvegardees(pieces);
    resultat.misAJour += misAJour;
    resultat.inchanges += inchanges;
  }
  return resultat;
}

/** Écrit les pièces d'un fichier de sauvegarde ; une pièce déjà présente ne se réécrit pas. */
async function ecrirePiecesSauvegardees(pieces: PieceSauvegardee[]): Promise<{ misAJour: number; inchanges: number }> {
  let misAJour = 0;
  let inchanges = 0;
  if (!piecesDisponibles()) return { misAJour, inchanges };
  for (const { piece, base64 } of pieces) {
    if (!piece || !base64) continue;
    if (await pieceExiste(piece)) {
      inchanges += 1;
      continue;
    }
    await ecrirePieceBase64(piece, base64);
    misAJour += 1;
  }
  await rafraichirImages();
  return { misAJour, inchanges };
}

/** Restaure une sauvegarde complète : chaque établissement reçoit son jeu de données (un établissement absent est recréé). */
async function importerSauvegardeComplete(complete: SauvegardeComplete<FichierSauvegarde>): Promise<ResultatImport> {
  const depart = getIdEtablissementActif();
  const resultats: ResultatImport[] = [];
  try {
    for (const entree of complete.etablissements) {
      if (!entree.sauvegarde?.donnees) throw new Error(TEXTES.sauvegarde.backup.ceFichierNEstPasUne);
      const locaux = await listEtablissements();
      const cible =
        etablissementDeLEntree(locaux, entree) ??
        (await creerEtablissement({ nom: entree.nom, animaux: entree.animaux }));
      await choisirEtablissementActif(cible.id);
      resultats.push(await appliquerSauvegarde(entree.sauvegarde));
    }
  } finally {
    await choisirEtablissementActif(depart);
  }
  const vide: ResultatImport = { annule: false, animaux: 0, fournisseurs: 0, clients: 0, comptesPcg: 0, contenus: 0, misAJour: 0, inchanges: 0 };
  return sommeDesCompteurs(resultats, vide);
}

/** Applique le jeu de données d'un établissement : tout ce qui diffère de ce que l'appareil contient est remplacé. */
async function appliquerSauvegarde(sauvegarde: FichierSauvegarde): Promise<ResultatImport> {
  let misAJour = 0;
  let inchanges = 0;
  /** N'écrit que ce qui diffère de ce que l'appareil contient déjà : le reste est laissé tel quel. */
  const appliquerSiDifferent = async (actuel: unknown, nouveau: unknown, ecrire: () => Promise<void>) => {
    if (JSON.stringify(actuel) === JSON.stringify(nouveau)) {
      inchanges += 1;
      return;
    }
    await ecrire();
    misAJour += 1;
  };

  let animaux = 0;
  for (const categorie of CATEGORIES_STOCKAGE) {
    const parAnnee = sauvegarde.donnees[categorie];
    if (!parAnnee) continue;
    for (const [anneeTexte, items] of Object.entries(parAnnee)) {
      const annee = Number(anneeTexte);
      if (!Number.isFinite(annee)) continue;
      const types = items as (RecordMap[typeof categorie] & { id: string })[];
      await appliquerSiDifferent(await loadYear(categorie, annee), types, async () => {
        await saveYear(categorie, annee, types);
        await reindexYear(categorie, annee, types);
      });
      if (categorie === CATEGORIE_STOCKAGE.CHEPTEL) animaux += types.length;
    }
  }

  if (Array.isArray(sauvegarde.fournisseurs)) {
    await appliquerSiDifferent(await listFournisseurs(), sauvegarde.fournisseurs, () =>
      remplacerTousFournisseurs(sauvegarde.fournisseurs),
    );
  }

  if (Array.isArray(sauvegarde.clients)) {
    await appliquerSiDifferent(await listClients(), sauvegarde.clients, () =>
      remplacerTousClients(sauvegarde.clients!),
    );
  }

  if (Array.isArray(sauvegarde.identification)) {
    await appliquerSiDifferent(await listDocumentsIdentification(), sauvegarde.identification, () =>
      remplacerTousDocumentsIdentification(sauvegarde.identification!),
    );
  }

  if (sauvegarde.partenaires && typeof sauvegarde.partenaires === 'object') {
    await enregistrerChoixPartenaires(choixLu(sauvegarde.partenaires));
  }

  // Les conventions et les parcelles : une sauvegarde sans l'une des deux (ancien format) garde ce qu'il y a déjà.
  if (Array.isArray(sauvegarde.conventions) || Array.isArray(sauvegarde.parcellesExploitant)) {
    await remplacerConventionsEtParcelles(
      Array.isArray(sauvegarde.conventions) ? sauvegarde.conventions : await listConventions(),
      Array.isArray(sauvegarde.parcellesExploitant) ? sauvegarde.parcellesExploitant : await listParcellesExploitant(),
    );
  }

  if (sauvegarde.dossiers && Array.isArray(sauvegarde.dossiers.sousDossiers)) {
    const dossiers = {
      sousDossiers: sauvegarde.dossiers.sousDossiers,
      elements: Array.isArray(sauvegarde.dossiers.elements) ? sauvegarde.dossiers.elements : [],
    };
    await appliquerSiDifferent(await lireArchiveDossiers(), dossiers, () =>
      remplacerArchiveDossiers(dossiers),
    );
  }

  if (sauvegarde.commercial && Array.isArray(sauvegarde.commercial.commandes)) {
    const commercial = normaliserArchiveCommercial(sauvegarde.commercial);
    await appliquerSiDifferent(await lireArchiveCommercial(), commercial, () =>
      remplacerArchiveCommercial(commercial),
    );
  }

  if (Array.isArray(sauvegarde.bibliotheque)) {
    const bibliotheque = normaliserBibliotheque(sauvegarde.bibliotheque);
    await appliquerSiDifferent(await lireBibliotheque(), bibliotheque, () => remplacerBibliotheque(bibliotheque));
  }

  if (sauvegarde.stock && Array.isArray(sauvegarde.stock.mouvements)) {
    const stock = normaliserArchiveStock(sauvegarde.stock);
    await appliquerSiDifferent(await lireArchiveStock(), stock, () => remplacerArchiveStock(stock));
  }

  if (Array.isArray(sauvegarde.pieces) && piecesDisponibles()) {
    for (const { piece, base64 } of sauvegarde.pieces) {
      if (!piece || !base64) continue;
      // Un fichier joint ne change jamais : s'il est déjà là, on ne le réécrit pas.
      if (await pieceExiste(piece)) {
        inchanges += 1;
        continue;
      }
      await ecrirePieceBase64(piece, base64);
      misAJour += 1;
    }
    await rafraichirImages();
  }

  if (Array.isArray(sauvegarde.comptesPcg)) {
    await appliquerSiDifferent(await listComptesPcg(), sauvegarde.comptesPcg, () =>
      remplacerTousComptesPcg(sauvegarde.comptesPcg!),
    );
  }

  if (sauvegarde.exploitation) {
    await appliquerSiDifferent((await getSettings()).exploitation, sauvegarde.exploitation, () =>
      updateSettings({ exploitation: sauvegarde.exploitation }).then(() => undefined),
    );
  }

  // Les espèces ajoutées ou modifiées d'abord : les types de l'établissement les citent.
  if (sauvegarde.especes && Array.isArray(sauvegarde.especes.ajoutees)) {
    await appliquerSiDifferent(await lireArchiveEspeces(), sauvegarde.especes, () =>
      remplacerArchiveEspeces(sauvegarde.especes!),
    );
  }

  // Les espèces de l'établissement : sans elles, les animaux d'une autre espèce que les chèvres resteraient masqués.
  if (sauvegarde.etablissement) {
    await appliquerProfilEtablissementActif(sauvegarde.etablissement);
  }

  // Les animaux ont changé : les poses de l'inventaire des boucles (dates comprises) se refont d'après eux.
  await synchroniserPoseBoucles();

  return {
    annule: false,
    animaux,
    fournisseurs: sauvegarde.fournisseurs?.length ?? 0,
    clients: sauvegarde.clients?.length ?? 0,
    comptesPcg: sauvegarde.comptesPcg?.length ?? 0,
    contenus: sauvegarde.dossiers?.elements?.length ?? 0,
    misAJour,
    inchanges,
  };
}
