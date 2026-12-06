import type { Chevre } from '@/features/cheptel/types';
import { avecIndicatif } from '@/features/export/services/lignesExport';
import { echapper, ecrireEtPartagerPdf } from '@/features/export/services/htmlPdf';
import {
  getSettings,
  identificationCheptel,
  indicatifMarquagePar,
  synchroBouclesActive,
} from '@/features/settings/settings';
import {
  bouclesDeLEspece,
  bouclesDeLInventaire,
  bouclesSelonLeCheptel,
  estArticleBoucleRouge,
  estArticleRebouclage,
  estBoucleDeRemplacement,
  libelleDeLaSorte,
  lignesDeRemplacement,
  nePasPoser,
  synchroniserPoseBoucles,
  texteDeLaRemarque,
  texteDeLaSortie,
  trierBoucles,
  trierParLotAchat,
} from '@/features/stock/services/boucles';
import type { ListeBoucles } from '@/features/stock/hooks/useListeBoucles';
import { lireArchiveStock } from '@/features/stock/repository';
import type { BoucleStock } from '@/features/stock/types';
import { STATUT_CHEVRE } from '@/shared/constants/cheptel';
import { FORMAT_EXPORT, NOM_FICHIER_EXPORT_BOUCLES } from '@/shared/constants/export';
import { ARTICLE_BOUCLE, ETAT_BOUCLE, GENRE_ARTICLE, TRI_BOUCLE } from '@/shared/constants/stock';
import { CATEGORIE_STOCKAGE } from '@/shared/constants/stockage';
import { especeCourante } from '@/shared/dictionnaire/animaux';
import { loadAllYears } from '@/shared/storage/localStore';
import { TEXTES } from '@/shared/textes';
import { formatDateShortFR, todayISO } from '@/shared/utils/dates';

const T = TEXTES.stock.boucles;
const P = TEXTES.export.pdf.boucles;

/** Ce que l'en-tête de la liste dit de l'exploitation : le nom, l'adresse et le n° de cheptel (comme sur le formulaire officiel). */
interface IdentiteListe {
  nom: string;
  adresse: string[];
  cheptel: string;
}

/** Une ligne de la liste imprimée : le n° d'identification, l'année de naissance, les dates de pose et les commentaires. */
export interface LigneListe {
  identification: string;
  naissance: string;
  pose: string;
  secondRepere: string;
  commentaires: string;
}

/** Une ligne de la liste des repères provisoires rouges : le repère perdu, son type, les deux dates de pose et les observations. */
export interface LigneRouge {
  perdu: string;
  /** « E » (électronique) ou « P » (plastique) ; vide quand on ne sait pas. */
  type: string;
  poseRouge: string;
  identique: string;
  observations: string;
}

/** Une liste imprimée : une sorte de boucles dans l'état choisi, sur le modèle de la « liste des repères » officielle. */
export interface ListeImprimee {
  /** Les boucles rouges : lignes du formulaire des repères provisoires rouges (les autres sortes ont `lignes`). */
  rouges?: LigneRouge[];
  /** Le titre : « LISTE DES REPERES EN STOCK » pour les boucles à poser, « … POSES » pour les posées. */
  titre: { debut: string; fin: string };
  sorte: string;
  filtre: string;
  lignes: LigneListe[];
  /** La date d'édition de cette liste, en clair (sa date d'achat) ; à défaut, celle du document. */
  edition?: string;
}

/** « FR 21228200888 » : l'indicatif et le numéro se lisent d'un trait ; les deux premières lettres (le pays) sont en gras à part. */
const identificationHtml = (identification: string): string => {
  const m = /^([A-Za-z]{2})\s*(.*)$/.exec(identification.trim());
  return m
    ? `<b class="pays">${echapper(m[1].toUpperCase())}</b>&nbsp;&nbsp;${echapper(m[2])}`
    : echapper(identification);
};

/** La ligne imprimée d'une boucle : l'animal qui la porte donne l'année de naissance, sa sortie et la remarque vont en commentaires. */
export function ligneDeLaListe(
  b: BoucleStock,
  animal: Pick<Chevre, 'dateNaissance'> | undefined,
  sortie: { statut: string; date?: string } | undefined,
  indicatif: string | undefined,
): LigneListe {
  const commentaires = [
    b.remarque ? texteDeLaRemarque(b.remarque) : undefined,
    !b.remarque && nePasPoser(b) ? T.nePasPoser : undefined,
    // Une boucle rouge ou de rebouclage s'achète en quantité, sans numéro : la date d'achat est ce qui la distingue.
    // Un rebouclage posé : sa date de pose ; sinon (boucle en stock) sa date d'achat, comme la boucle rouge.
    estArticleRebouclage(b.article) && b.datePose
      ? P.poseLe(formatDateShortFR(b.datePose))
      : estBoucleDeRemplacement(b.article) && b.dateAchat
        ? P.achatLe(formatDateShortFR(b.dateAchat))
        : undefined,
    sortie ? texteDeLaSortie(sortie.statut, sortie.date) || P.oui : undefined,
  ].filter(Boolean);
  return {
    identification: avecIndicatif(b.numero, indicatif),
    naissance: animal?.dateNaissance?.slice(0, 4) ?? '',
    pose: b.datePose ? formatDateShortFR(b.datePose) : '',
    // Le second repère se pose le même jour que le premier.
    secondRepere: b.datePose ? formatDateShortFR(b.datePose) : '',
    commentaires: commentaires.join(' — '),
  };
}

/**
 * La ligne imprimée d'une boucle rouge (repère provisoire) : le repère perdu est le numéro de la boucle de l'animal, la pose de la
 * boucle rouge est sa date, la pose du repère à l'identique est la date de rebouclage de l'animal ; les observations sont la remarque et
 * la cause de la mort. Une boucle rouge en stock n'a ni
 * numéro ni date de pose : sa ligne reste vide (sans observation).
 */
export function ligneRouge(
  b: BoucleStock,
  animal: Pick<Chevre, 'dateRebouclage'> | undefined,
  sortie: { statut: string; date?: string } | undefined,
  indicatif: string | undefined,
  type: string,
): LigneRouge {
  const observations = [
    b.remarque ? texteDeLaRemarque(b.remarque) : undefined,
    !b.remarque && nePasPoser(b) ? T.nePasPoser : undefined,
    sortie ? texteDeLaSortie(sortie.statut, sortie.date) || P.oui : undefined,
  ].filter(Boolean);
  return {
    perdu: avecIndicatif(b.numero, indicatif),
    type: b.numero ? type : '',
    poseRouge: b.datePose ? formatDateShortFR(b.datePose) : '',
    identique: animal?.dateRebouclage ? formatDateShortFR(animal.dateRebouclage) : '',
    observations: observations.join(' — '),
  };
}

/**
 * Le type d'un repère perdu d'après l'inventaire : « E » (électronique) quand son numéro est celui d'un tiptag, « P » (plastique) quand
 * c'est celui d'une boucle ; vide quand l'inventaire ne le connaît pas.
 */
export function typeDuRepere(
  numero: string,
  tiptags: ReadonlySet<string>,
  boucles: ReadonlySet<string>,
): string {
  const n = numero.trim();
  return tiptags.has(n) ? 'E' : boucles.has(n) ? 'P' : '';
}

/**
 * Sépare les boucles d'avant et d'après la date d'installation de l'exploitant actuel : une boucle posée est d'avant quand sa date de
 * pose précède cette date, sinon (non posée) sa date d'achat ; sans date, elle est d'après (une boucle en stock est à l'exploitant
 * actuel). Une boucle non posée suit sa commande : quand une autre boucle de la même facture est posée depuis l'installation, elle est
 * d'après, même si la commande est plus ancienne. `toutes` : toutes les boucles de la sorte (pas seulement celles imprimées), où se
 * retrouvent les autres boucles de la commande.
 */
export function separerSelonInstallation(
  boucles: BoucleStock[],
  installation: string,
  toutes: BoucleStock[] = boucles,
): { avant: BoucleStock[]; apres: BoucleStock[] } {
  const commandesEnCours = new Set(
    toutes.filter((b) => b.factureId && b.datePose && b.datePose >= installation).map((b) => b.factureId),
  );
  const avant: BoucleStock[] = [];
  const apres: BoucleStock[] = [];
  for (const b of boucles) {
    const date = b.datePose ?? b.dateAchat;
    const suitSaCommande = !b.datePose && !!b.factureId && commandesEnCours.has(b.factureId);
    (!suitSaCommande && date && date < installation ? avant : apres).push(b);
  }
  return { avant, apres };
}

const titreDeLEtat = (etat: string): { debut: string; fin: string } => ({
  debut: P.titreListe,
  fin: etat === ETAT_BOUCLE.NON_POSEE ? P.enStock : etat === ETAT_BOUCLE.POSEE ? P.poses : '',
});

/** Le nombre de lignes de chaque page : celui du formulaire officiel, toujours le même (les lignes manquantes restent vides). */
export const LIGNES_PAR_PAGE_REPERES = 30;

/** Les lignes d'une liste réparties en pages de trente, la dernière complétée de lignes vides ; une page vide quand il n'y a rien. */
export function pagesDesReperes<L>(lignes: L[]): (L | undefined)[][] {
  const nombre = Math.max(1, Math.ceil(lignes.length / LIGNES_PAR_PAGE_REPERES));
  return Array.from({ length: nombre }, (_, p) =>
    Array.from({ length: LIGNES_PAR_PAGE_REPERES }, (_, i) => lignes[p * LIGNES_PAR_PAGE_REPERES + i]),
  );
}

/*
 * Le formulaire est dessiné sur une feuille de 595 × 842 (l'A4) : comme les autres formulaires, elle s'agrandit d'un tiers sur Android et
 * sur l'ordinateur (--k, voir htmlPdf.ts et bureau/print.ts). L'en-tête et le tableau de trente lignes remplissent la page.
 */
const STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; }
  .page-repere { width: calc(595px * var(--k, 1)); height: calc(842px * var(--k, 1)); position: relative; overflow: hidden; page-break-after: always; }
  .page-repere:last-child { page-break-after: auto; }
  .feuille { position: absolute; left: 0; top: 0; width: 595px; height: 842px; padding: 22px 28px 12px; transform-origin: 0 0; transform: scale(var(--k, 1)); }
  .haut { height: 66px; text-align: center; }
  h1 { margin: 0; font-size: 24px; line-height: 28px; font-weight: 700; letter-spacing: 0.3px; }
  h1 .fin { font-size: 22px; margin-left: 5px; }
  h1.long { font-size: 20px; }
  td.indice { text-align: center; font-size: 12px; font-weight: 700; }
  .edition { font-size: 13px; line-height: 15px; margin-top: 1px; }
  .sorte { font-size: 10px; line-height: 12px; color: #444; margin-top: 1px; }
  .entete { height: 62px; display: flex; justify-content: space-between; align-items: flex-start; margin-top: 4px; }
  .identite { display: grid; grid-template-columns: 52px auto; row-gap: 3px; font-size: 12.5px; line-height: 15px; }
  .identite .nom { text-transform: uppercase; }
  .cheptel { display: flex; align-items: center; gap: 7px; font-size: 12.5px; margin-right: 2px; }
  .cheptel .case { border: 1.4px solid #111; padding: 3px 12px; font-size: 15px; font-weight: 700; letter-spacing: 1px; min-width: 112px; text-align: center; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; border: 1.5px solid #111; }
  th { height: 36px; border: 1.1px solid #111; font-weight: 400; font-size: 8.5px; padding: 2px 3px; line-height: 1.2; }
  td { height: 20px; border: 1.1px solid #111; padding: 0 5px; font-size: 9px; line-height: 1.1; vertical-align: middle; overflow: hidden; }
  td.numero { font-size: 12px; font-weight: 700; padding-left: 9px; white-space: nowrap; }
  td.centre { text-align: center; font-size: 10px; }
  .note { font-size: 8.5px; line-height: 10px; margin-top: 3px; height: 22px; overflow: hidden; }
`;

const ligneHtml = (l: LigneListe | undefined): string =>
  l
    ? `<tr>
        <td class="numero">${identificationHtml(l.identification)}</td>
        <td class="centre">${echapper(l.naissance)}</td>
        <td class="centre">${echapper(l.pose)}</td>
        <td class="centre">${echapper(l.secondRepere)}</td>
        <td>${echapper(l.commentaires)}</td>
      </tr>`
    : '<tr><td class="numero"></td><td></td><td></td><td></td><td></td></tr>';

/** Une page de la liste : l'en-tête (titre, édition, nom, adresse, n° de cheptel), le tableau de trente lignes et la note. */
function pageHtml(
  liste: ListeImprimee,
  lignes: (LigneListe | undefined)[],
  identite: IdentiteListe,
  edition: string,
): string {
  return `<section class="page-repere"><div class="feuille">
  <div class="haut">
    <h1>${echapper(liste.titre.debut)}${liste.titre.fin ? ` <span class="fin">${echapper(liste.titre.fin)}</span>` : ''}</h1>
    <div class="edition">${echapper(P.edition(edition))}</div>
    <div class="sorte">${echapper(liste.sorte)}</div>
  </div>
  <div class="entete">
    <div class="identite">
      <span>${echapper(P.nom)}</span><span class="nom">${echapper(identite.nom)}</span>
      <span>${echapper(P.adresse)}</span><span>${identite.adresse.map(echapper).join('<br/>')}</span>
    </div>
    <div class="cheptel"><span>${echapper(P.cheptel)}</span><span class="case">${echapper(identite.cheptel)}</span></div>
  </div>
  <table>
    <colgroup><col style="width:24.9%"/><col style="width:14.3%"/><col style="width:14.6%"/><col style="width:14.8%"/><col style="width:31.4%"/></colgroup>
    <thead><tr>
      <th>${echapper(P.colonnes.identification)}</th>
      <th>${echapper(P.colonnes.naissance)}</th>
      <th>${echapper(P.colonnes.pose)}</th>
      <th>${echapper(P.colonnes.secondRepere)}</th>
      <th>${echapper(P.colonnes.commentaires)}</th>
    </tr></thead>
    <tbody>${lignes.map(ligneHtml).join('')}</tbody>
  </table>
  <div class="note">${echapper(P.noteCommentaires)}</div>
</div></section>`;
}

const ligneRougeHtml = (l: LigneRouge | undefined, indice: number): string =>
  `<tr>
        <td class="indice">${indice}</td>
        <td class="numero">${l?.perdu ? identificationHtml(l.perdu) : ''}</td>
        <td class="centre">${echapper(l?.type ?? '')}</td>
        <td class="centre">${echapper(l?.poseRouge ?? '')}</td>
        <td class="centre">${echapper(l?.identique ?? '')}</td>
        <td>${echapper(l?.observations ?? '')}</td>
      </tr>`;

/** L'en-tête d'une page : le titre, l'édition, la sorte, puis le nom, l'adresse et le n° de cheptel. */
const enteteHtml = (
  liste: ListeImprimee,
  identite: IdentiteListe,
  edition: string,
  classeTitre = '',
): string => `
  <div class="haut">
    <h1${classeTitre ? ` class="${classeTitre}"` : ''}>${echapper(liste.titre.debut)}${liste.titre.fin ? ` <span class="fin">${echapper(liste.titre.fin)}</span>` : ''}</h1>
    <div class="edition">${echapper(P.edition(edition))}</div>
    <div class="sorte">${echapper(liste.sorte)}</div>
  </div>
  <div class="entete">
    <div class="identite">
      <span>${echapper(P.nom)}</span><span class="nom">${echapper(identite.nom)}</span>
      <span>${echapper(P.adresse)}</span><span>${identite.adresse.map(echapper).join('<br/>')}</span>
    </div>
    <div class="cheptel"><span>${echapper(P.cheptel)}</span><span class="case">${echapper(identite.cheptel)}</span></div>
  </div>`;

/** Une page de la liste des repères provisoires rouges : trente lignes numérotées de 1 à 30, comme le formulaire officiel. */
function pageRougesHtml(
  liste: ListeImprimee,
  lignes: (LigneRouge | undefined)[],
  identite: IdentiteListe,
  edition: string,
): string {
  const C = P.rouges;
  return `<section class="page-repere"><div class="feuille">${enteteHtml(liste, identite, edition, 'long')}
  <table>
    <colgroup><col style="width:6.8%"/><col style="width:19.9%"/><col style="width:12.7%"/><col style="width:15.4%"/><col style="width:15.2%"/><col style="width:30%"/></colgroup>
    <thead><tr>
      <th>${echapper(C.indice)}</th>
      <th>${echapper(C.perdu)}</th>
      <th>${C.type.map(echapper).join('<br/>')}</th>
      <th>${echapper(C.poseRouge)}</th>
      <th>${echapper(C.identique)}</th>
      <th>${echapper(C.observations)}</th>
    </tr></thead>
    <tbody>${lignes.map((l, i) => ligneRougeHtml(l, i + 1)).join('')}</tbody>
  </table>
</div></section>`;
}

/** Une page blanche : de quoi que la section suivante commence sur un recto à l'impression recto verso. */
const pageBlancheHtml = '<section class="page-repere"><div class="feuille"></div></section>';

/**
 * Les pages du document, section après section (chaque sorte de boucles, avant et après l'installation). Pour l'impression recto
 * verso, chaque section commence sur un recto : une section d'un nombre impair de pages est suivie d'une page blanche.
 */
export function pagesDuDocument(listes: ListeImprimee[], identite: IdentiteListe, edition: string): string[] {
  return listes.flatMap((l, i) => {
    const date = l.edition ?? edition;
    const pages = l.rouges
      ? pagesDesReperes(l.rouges).map((page) => pageRougesHtml(l, page, identite, date))
      : pagesDesReperes(l.lignes).map((page) => pageHtml(l, page, identite, date));
    return i < listes.length - 1 && pages.length % 2 === 1 ? [...pages, pageBlancheHtml] : pages;
  });
}

/** Les listes de repères en HTML : par sorte de boucles, des pages de trente lignes, chacune avec son en-tête, comme le formulaire officiel. */
export function bouclesHtml(listes: ListeImprimee[], identite: IdentiteListe, edition: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>${STYLES}</style>
</head>
<body>
${pagesDuDocument(listes, identite, edition).join('\n')}
</body>
</html>`;
}

/** Imprime les listes de boucles telles que les filtres les montrent, présentées comme la « liste des repères » officielle. */
/** L'ordre des sections à l'impression : les boucles, les tiptag, le rebouclage, puis les repères provisoires rouges. */
const RANG_DES_SORTES = [
  ARTICLE_BOUCLE.BOUCLES,
  ARTICLE_BOUCLE.TIPTAG,
  ARTICLE_BOUCLE.REBOUCLAGE,
  ARTICLE_BOUCLE.ROUGES,
].map((code) => `${GENRE_ARTICLE.BOUCLE}:${code}`);

/** Ce qu'il faut d'une liste de boucles pour l'imprimer : l'écran des contrôles en a davantage (filtres, tri), mais l'impression n'en a pas besoin. */
export type ListeAImprimer = Pick<
  ListeBoucles,
  'article' | 'etat' | 'lignes' | 'toutes' | 'animaux' | 'morts' | 'sorties'
> & {
  /** La date d'édition de cette liste (la date d'achat de ses boucles) ; à défaut, celle d'aujourd'hui. */
  dateEdition?: string;
};

export async function exporterBouclesPdf(
  listesDeLEcran: ListeAImprimer[],
  nom: string = NOM_FICHIER_EXPORT_BOUCLES,
): Promise<void> {
  const rang = (l: ListeAImprimer) => {
    const i = RANG_DES_SORTES.indexOf(l.article ?? '');
    return i < 0 ? RANG_DES_SORTES.length : i;
  };
  const listes = [...listesDeLEcran].sort((x, y) => rang(x) - rang(y));
  const settings = await getSettings();
  const espece = especeCourante();
  const indicatif = indicatifMarquagePar(settings.exploitation)(espece);
  const infos = settings.exploitation;
  const identite: IdentiteListe = {
    nom: infos?.nomExploitant?.trim() ?? '',
    adresse: (infos?.adresseExploitant ?? '')
      .split(/\n|,\s*(?=\d{5}\b)/)
      .map((l) => l.trim())
      .filter(Boolean),
    cheptel: identificationCheptel(infos, espece).numeroCheptel?.trim() ?? '',
  };
  const installation = infos?.dateInstallation;
  const ligneDe = (liste: ListeAImprimer, b: BoucleStock) =>
    ligneDeLaListe(
      b,
      b.chevreId ? liste.animaux.get(b.chevreId) : undefined,
      b.chevreId && liste.morts.has(b.chevreId)
        ? (liste.sorties.get(b.chevreId) ?? { statut: '' })
        : undefined,
      indicatif,
    );
  // Le type d'un repère perdu (E ou P) : d'après les listes de tiptag et de boucles de l'inventaire.
  const numerosDe = (article: string) =>
    new Set(listes.filter((l) => l.article === article).flatMap((l) => l.toutes.map((b) => b.numero.trim())));
  const tiptags = numerosDe(`${GENRE_ARTICLE.BOUCLE}:${ARTICLE_BOUCLE.TIPTAG}`);
  const plastiques = numerosDe(`${GENRE_ARTICLE.BOUCLE}:${ARTICLE_BOUCLE.BOUCLES}`);
  const rougeDe = (liste: ListeAImprimer, b: BoucleStock) =>
    ligneRouge(
      b,
      b.chevreId ? liste.animaux.get(b.chevreId) : undefined,
      b.chevreId && liste.morts.has(b.chevreId)
        ? (liste.sorties.get(b.chevreId) ?? { statut: '' })
        : undefined,
      indicatif,
      typeDuRepere(b.numero, tiptags, plastiques),
    );
  const imprimees: ListeImprimee[] = listes.flatMap((liste) => {
    // Les lots dans l'ordre d'achat (les boucles de remplacement gardent leur ordre : les poses, puis celles en stock).
    const boucles = estBoucleDeRemplacement(liste.article) ? liste.lignes : trierParLotAchat(liste.lignes);
    const rouge = estArticleBoucleRouge(liste.article);
    const base = {
      titre: rouge ? { debut: P.titreRouges, fin: '' } : titreDeLEtat(liste.etat),
      sorte: libelleDeLaSorte(liste.article),
      edition: liste.dateEdition ? formatDateShortFR(liste.dateEdition) : undefined,
    };
    const filtre = T.etat[liste.etat];
    /** Une liste imprimée avec ces boucles : le formulaire des repères provisoires rouges, ou celui des repères. */
    const imprimee = (bs: BoucleStock[], filtreDuGroupe: string): ListeImprimee =>
      rouge
        ? { ...base, filtre: filtreDuGroupe, lignes: [], rouges: bs.map((b) => rougeDe(liste, b)) }
        : { ...base, filtre: filtreDuGroupe, lignes: bs.map((b) => ligneDe(liste, b)) };
    if (!installation) return [imprimee(boucles, filtre)];
    // Les boucles d'avant et d'après l'installation sont sur des pages différentes (une liste sans boucle d'un côté n'a pas de page).
    const { avant, apres } = separerSelonInstallation(boucles, installation, liste.toutes);
    const date = formatDateShortFR(installation);
    return [
      ...(avant.length > 0 ? [imprimee(avant, `${filtre} · ${P.avantInstallation(date)}`)] : []),
      ...(apres.length > 0 || avant.length === 0
        ? [imprimee(apres, `${filtre} · ${P.depuisInstallation(date)}`)]
        : []),
    ];
  });
  await ecrireEtPartagerPdf(
    bouclesHtml(imprimees, identite, formatDateShortFR(todayISO())),
    `${nom}.${FORMAT_EXPORT.PDF}`,
    P.titre,
    { sansMarges: true },
  );
}

/**
 * Le répertoire de boucles du troupeau (boucles, boucles rouges, rebouclage, tiptag), sans filtre et trié par numéro : le même calcul que la liste de
 * l'écran des contrôles, fait ici hors écran pour le dossier PAC. Il s'archive dans les documents générés (sur le bureau et le téléphone).
 */
/**
 * Une période du répertoire : une année (les boucles achetées cette année-là), ou les boucles achetées avant l'installation de l'exploitation.
 * Sans période : toutes les boucles.
 */
export type PeriodeRepertoire = { annee: number } | { avantInstallation: true };

/** Le nom du fichier d'un répertoire (sans extension) : celui de la période, ou du répertoire complet. */
export function nomFichierRepertoire(periode?: PeriodeRepertoire): string {
  if (!periode) return NOM_FICHIER_EXPORT_BOUCLES;
  return 'annee' in periode
    ? `${NOM_FICHIER_EXPORT_BOUCLES}_${periode.annee}`
    : `${NOM_FICHIER_EXPORT_BOUCLES}_avant_installation`;
}

/** Les sorties du répertoire, dans l'ordre d'impression, avec leur nom court (« boucles, tiptag, rebouclage, rouge »). */
const SORTES_DU_REPERTOIRE: readonly { article: string; court: string }[] = [
  { article: `${GENRE_ARTICLE.BOUCLE}:${ARTICLE_BOUCLE.BOUCLES}`, court: 'Boucles' },
  { article: `${GENRE_ARTICLE.BOUCLE}:${ARTICLE_BOUCLE.TIPTAG}`, court: 'Tiptag' },
  { article: `${GENRE_ARTICLE.BOUCLE}:${ARTICLE_BOUCLE.REBOUCLAGE}`, court: 'Rebouclage' },
  { article: `${GENRE_ARTICLE.BOUCLE}:${ARTICLE_BOUCLE.ROUGES}`, court: 'Rouge' },
];

/** Ce que lit un répertoire : les boucles de l'espèce telles que le cheptel les donne, et les sorties des animaux. */
async function lireLesBoucles() {
  const [settings, stock, animaux] = await Promise.all([
    getSettings(),
    lireArchiveStock(),
    loadAllYears(CATEGORIE_STOCKAGE.CHEPTEL),
  ]);
  const boucles = bouclesDeLEspece(stock.boucles);
  const partis = animaux.filter((a) => a.statut !== STATUT_CHEVRE.VIVANTE);
  return {
    mouvements: stock.mouvements,
    bouclesAvecDates: synchroBouclesActive(settings.exploitation)
      ? bouclesSelonLeCheptel(boucles, animaux)
      : boucles,
    installation: settings.exploitation?.dateInstallation,
    morts: new Set(partis.map((a) => a.id)),
    sorties: new Map(partis.map((a) => [a.id, { statut: a.statut, date: a.dateStatut }])),
    parId: new Map(animaux.map((a) => [a.id, a])),
  };
}

type LectureDesBoucles = Awaited<ReturnType<typeof lireLesBoucles>>;

/** Les boucles d'une sorte, toutes périodes confondues. Une boucle de remplacement (rouge, rebouclage) : une ligne par boucle, posée ou en stock. */
function bouclesDeLaSorte(lecture: LectureDesBoucles, article: string): BoucleStock[] {
  const source = estBoucleDeRemplacement(article)
    ? [
        ...lecture.bouclesAvecDates.filter((b) => b.article !== article),
        ...lignesDeRemplacement(article, lecture.bouclesAvecDates, lecture.mouvements),
      ]
    : lecture.bouclesAvecDates;
  return bouclesDeLInventaire({ boucles: source }, ETAT_BOUCLE.TOUT, article);
}

/**
 * Le filtre d'une période : une boucle entre d'après sa date d'achat (une boucle sans date d'achat n'a pas d'année : elle n'entre que dans le
 * répertoire complet). Sans période : toutes les boucles.
 */
function dansLaPeriode(periode: PeriodeRepertoire | undefined, installation: string | undefined) {
  return (b: BoucleStock): boolean => {
    if (!periode) return true;
    if (!b.dateAchat) return false;
    if ('annee' in periode) return Number(b.dateAchat.slice(0, 4)) === periode.annee;
    return !!installation && b.dateAchat < installation;
  };
}

/** Ce qu'une période du répertoire contient : ses sortes de boucles, et les dates d'achat de ses boucles (la plus ancienne d'abord). */
export interface ResumePeriode {
  sortes: string[];
  achats: string[];
}

/** Le résumé de chaque période, dans l'ordre demandé : une sorte n'y figure que si elle y a des boucles. Ne génère rien. */
export async function resumeDesPeriodes(periodes: PeriodeRepertoire[]): Promise<ResumePeriode[]> {
  const lecture = await lireLesBoucles();
  const sortes = SORTES_DU_REPERTOIRE.map((s) => ({
    court: s.court,
    boucles: bouclesDeLaSorte(lecture, s.article),
  }));
  return periodes.map((periode) => {
    const dedans = dansLaPeriode(periode, lecture.installation);
    const parSorte = sortes.map(({ court, boucles }) => ({ court, deLaPeriode: boucles.filter(dedans) }));
    return {
      sortes: parSorte.filter((s) => s.deLaPeriode.length > 0).map((s) => s.court),
      achats: [...new Set(parSorte.flatMap((s) => s.deLaPeriode.map((b) => b.dateAchat ?? '')))]
        .filter(Boolean)
        .sort(),
    };
  });
}

export async function genererRepertoireBoucles(periode?: PeriodeRepertoire): Promise<void> {
  // Les poses se remettent d'après les fiches du cheptel avant de lire les boucles, comme à l'écran.
  await synchroniserPoseBoucles();
  const lecture = await lireLesBoucles();
  const dedans = dansLaPeriode(periode, lecture.installation);
  const nomDuRepertoire = nomFichierRepertoire(periode);
  /**
   * Les listes d'une sorte de boucles : une liste par date d'achat (les boucles commandées en plusieurs fois s'impriment chacune avec la date
   * de sa commande), la plus récente d'abord.
   */
  const listesDe = (article: string): ListeAImprimer[] => {
    const remplacement = estBoucleDeRemplacement(article);
    const toutes = bouclesDeLaSorte(lecture, article).filter(dedans);
    const dates = [...new Set(toutes.map((b) => b.dateAchat ?? ''))].sort().reverse();
    // Une sorte sans aucune boucle dans la période n'a pas de liste : elle ne s'imprime pas.
    return dates.map((date) => {
      const classees = trierBoucles(
        toutes.filter((b) => (b.dateAchat ?? '') === date),
        TRI_BOUCLE.NUMERO,
        true,
      );
      return {
        article,
        etat: ETAT_BOUCLE.TOUT,
        toutes,
        dateEdition: date || undefined,
        // Une boucle de remplacement (rouge, rebouclage) s'achète en quantité : celles en stock, à numéro vide, à la fin.
        lignes: remplacement
          ? [...classees.filter((b) => b.numero), ...classees.filter((b) => !b.numero)]
          : classees,
        animaux: lecture.parId,
        morts: lecture.morts,
        sorties: lecture.sorties,
      };
    });
  };
  await exporterBouclesPdf(
    SORTES_DU_REPERTOIRE.flatMap((s) => listesDe(s.article)),
    nomDuRepertoire,
  );
}
