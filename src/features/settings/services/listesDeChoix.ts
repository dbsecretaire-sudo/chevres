import { categoriesDepenseDuMode } from '@/features/comptabilite/utils/categories';
import { choixProposes, nomDuChoix, type Choix, type ListePerso } from '@/features/settings/services/listesPerso';
import { CIRCUIT_VENTE } from '@/shared/constants/commercial';
import { OBJET_ASSURANCE } from '@/shared/constants/comptabilite';
import { TYPE_DOCUMENT_TERRAIN } from '@/shared/constants/controles';
import { LABEL_CATEGORIE_DEPENSE, LABEL_CIRCUIT_VENTE, LABEL_OBJET_ASSURANCE } from '@/shared/textes/libelles';
import { TEXTES_EXPLOITATION } from '@/shared/textes/exploitation';

/** Les listes que l'utilisateur personnalise (leur clé dans les réglages). */
export type CleListePerso = 'objetsAssurance' | 'categoriesDepense' | 'circuitsVente' | 'typesDocument';

/** Ce que couvre une assurance, d'office : les bâtiments, les animaux, les visiteurs, un véhicule. */
export const objetsAssuranceDOffice = (): { id: string; nom: string }[] =>
  Object.values(OBJET_ASSURANCE).map((id) => ({ id, nom: LABEL_OBJET_ASSURANCE[id] }));

/** Les catégories de dépense d'office du type d'établissement (élevage, entreprise). Leur nom reste celui de l'application : il porte leur sens comptable. */
export const categoriesDepenseDOffice = (): { id: string; nom: string }[] =>
  categoriesDepenseDuMode().map((id) => ({ id, nom: LABEL_CATEGORIE_DEPENSE[id] }));

/** Les choix d'« Assurance de » : ceux d'office, renommés ou masqués, et ceux de l'utilisateur ; le choix déjà fait reste proposé même masqué. */
export const choixObjetsAssurance = (perso: ListePerso | undefined, choisi?: string): Choix[] =>
  choixProposes(objetsAssuranceDOffice(), perso, choisi ? [choisi] : []);

/** Le nom d'un « Assurance de » (d'office, renommé ou ajouté). */
export const nomObjetAssurance = (id: string, perso: ListePerso | undefined): string => nomDuChoix(id, objetsAssuranceDOffice(), perso);

/** Les circuits de vente d'office (la ferme, le marché, les paniers…). */
export const circuitsDOffice = (): { id: string; nom: string }[] =>
  Object.values(CIRCUIT_VENTE).map((id) => ({ id, nom: LABEL_CIRCUIT_VENTE[id] }));

/** Les circuits proposés pour une vente ou une commande : ceux d'office (renommés, sauf les masqués) et ceux de l'utilisateur ; le circuit déjà choisi reste proposé. */
export const choixCircuits = (perso: ListePerso | undefined, choisi?: string): Choix[] =>
  choixProposes(circuitsDOffice(), perso, choisi ? [choisi] : []);

/** Le nom d'un circuit (d'office, renommé ou ajouté). */
export const nomCircuit = (id: string, perso: ListePerso | undefined): string => nomDuChoix(id, circuitsDOffice(), perso);

/** Le libellé de la parcelle : le premier type du volet Terrains, qu'on ne masque pas (il sert au formulaire des surfaces). */
const LIBELLE_PARCELLE = TEXTES_EXPLOITATION.controles.typeDocument.types.parcelle;

/** Les types de document d'office du volet Terrains (assurance récolte, registre, récapitulatif). La parcelle n'en fait pas partie : elle reste toujours proposée. */
export const typesDocumentDOffice = (): { id: string; nom: string }[] =>
  [
    TYPE_DOCUMENT_TERRAIN.ASSURANCE_RECOLTE,
    TYPE_DOCUMENT_TERRAIN.REGISTRE_PARCELLAIRE,
    TYPE_DOCUMENT_TERRAIN.RECAPITULATIF_ASSOLEMENTS,
  ].map((id) => ({ id, nom: TEXTES_EXPLOITATION.controles.typeDocument.types[id] }));

/** Les types de document proposés : la parcelle, puis ceux d'office (renommés, sauf les masqués) et ceux de l'utilisateur ; le type déjà choisi reste proposé. */
export const choixTypesDocument = (perso: ListePerso | undefined, choisi?: string): Choix[] => [
  { id: TYPE_DOCUMENT_TERRAIN.PARCELLE, nom: LIBELLE_PARCELLE, perso: false },
  ...choixProposes(typesDocumentDOffice(), perso, choisi ? [choisi] : []),
];

/** Le nom d'un type de document (la parcelle, un type d'office renommé, un type ajouté). */
export const nomTypeDocument = (id: string, perso: ListePerso | undefined): string =>
  id === TYPE_DOCUMENT_TERRAIN.PARCELLE ? LIBELLE_PARCELLE : nomDuChoix(id, typesDocumentDOffice(), perso);
