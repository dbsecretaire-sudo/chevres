import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { FormField } from '@/shared/components/FormField';
import { SelectField } from '@/shared/components/SelectField';
import { SelectFieldEditable } from '@/shared/components/SelectFieldEditable';
import { useAdresseCourante } from '@/shared/hooks/useAdresseCourante';
import { parseDecimal } from '@/shared/utils/nombres';
import { commonStyles } from '@/shared/styles/commonStyles';
import type { LigneAlimentForm } from '@/features/comptabilite/forms/lignesAlimentation';
import { LABEL_ACTIVITE_COMPTABLE, LABEL_UNITE_CONDITIONNEMENT } from '@/shared/textes/libelles';
import { POIDS_UNITE_CONDITIONNEMENT, TYPES_ALIMENT_CONDITIONNES } from '@/shared/constants/planComptable';
import type { TypeAliment, UniteConditionnement } from '@/features/comptabilite/types';
import { typesAlimentEspece } from '@/features/comptabilite/utils/alimentation';
import { OPTIONS_TAUX_TVA } from '@/features/comptabilite/utils/tva';
import { lireArchiveStock } from '@/features/stock/repository';
import { articlesDuGenre } from '@/features/stock/services/stock';
import type { ArchiveStock } from '@/features/stock/types';
import { ROUTES } from '@/shared/constants/routes';
import { CHOIX_EQUIPEMENT, CHOIX_MATERIEL, GENRE_ARTICLE, SECTION_STOCK } from '@/shared/constants/stock';
import { especesActives, type EspeceAnimale } from '@/shared/dictionnaire/animaux';
import { TYPE_ALIMENT } from '@/shared/constants/comptabilite';
import { TEXTES } from '@/shared/textes';
import { BoutonCadeau } from '@/features/comptabilite/components/BoutonCadeau';
import { formatMontant } from '@/shared/utils/dates';

/** Début de la valeur d'un aliment ajouté au stock (suivie de son nom) : il s'enregistre comme « autre » avec ce nom. */
const PREFIXE_AJOUTE = 'ajoute:';

/** La nature d'un achat d'aliment (les matériels et les équipements ont leurs propres choix, CHOIX_MATERIEL et CHOIX_EQUIPEMENT). */
const CHOIX_ALIMENT = 'aliment';

const ARCHIVE_VIDE: ArchiveStock = {
  mouvements: [],
  articles: [],
  conditionnements: {},
  ordres: {},
  noms: {},
  lait: [],
  prix: {},
};

/** La valeur du choix d'une ligne : son type d'office, ou « ajoute:nom » pour un aliment ajouté au stock. */
const valeurDe = (ligne: LigneAlimentForm): string =>
  ligne.type === TYPE_ALIMENT.AUTRE ? `${PREFIXE_AJOUTE}${ligne.typeLibre}` : ligne.type;

/**
 * Les choix d'un achat d'aliment : sa nature (aliment, matériel, équipement), ses articles (ceux du stock de l'espèce), son titre et le
 * stock où les modifier. Le stock se relit à chaque retour sur l'écran.
 */
export function useChoixAliments(especeFacture: EspeceAnimale) {
  const router = useRouter();
  const retour = useAdresseCourante();
  const [stock, setStock] = useState<ArchiveStock>(ARCHIVE_VIDE);
  useFocusEffect(
    useCallback(() => {
      lireArchiveStock().then(setStock);
    }, []),
  );

  /** Le matériel du stock (celui du bâtiment : grillage, poteaux…, pas l'équipement de fromagerie). */
  const materielDuStock = () => articlesDuGenre(GENRE_ARTICLE.BATIMENT, stock, especeFacture);
  /** L'équipement consommable du stock (gants, filtres…). */
  const equipementDuStock = () => articlesDuGenre(GENRE_ARTICLE.EQUIPEMENT, stock, especeFacture);
  const estEquipement = (ligne: LigneAlimentForm) =>
    !!ligne.equipement ||
    (ligne.type === TYPE_ALIMENT.AUTRE && equipementDuStock().some((a) => a.libelle === ligne.typeLibre));
  const estMateriel = (ligne: LigneAlimentForm) =>
    !!ligne.materiel ||
    (ligne.type === TYPE_ALIMENT.AUTRE && materielDuStock().some((a) => a.libelle === ligne.typeLibre));

  /** Le titre d'une ligne : « Aliment 1 », « Matériel 2 » ou « Équipement 3 ». */
  const titreDeLaLigne = (ligne: LigneAlimentForm) =>
    estEquipement(ligne)
      ? TEXTES.comptabilite.lignesAlimentationEditor.equipementValeur
      : estMateriel(ligne)
        ? TEXTES.comptabilite.lignesAlimentationEditor.materielValeur
        : TEXTES.comptabilite.lignesAlimentationEditor.alimentValeur;

  /** Les aliments proposés pour une espèce : ceux d'office, puis ceux ajoutés au stock (valeur : type, ou « ajoute:nom »). */
  const optionsAliments = (espece: Parameters<typeof typesAlimentEspece>[0], ligne: LigneAlimentForm) => {
    // Une ligne de matériel ou d'équipement (choisie comme telle dans la liste des cheptels) ne propose que cela ; sinon, que les aliments.
    const autre = estMateriel(ligne) || estEquipement(ligne);
    const options = (
      estEquipement(ligne)
        ? equipementDuStock()
        : estMateriel(ligne)
          ? materielDuStock()
          : articlesDuGenre(GENRE_ARTICLE.ALIMENT, stock, espece)
    ).map((a) => ({
      value: a.id || autre ? `${PREFIXE_AJOUTE}${a.libelle}` : a.cle.split(':')[1],
      label: a.libelle,
    }));
    // Une ancienne saisie libre (« autre » avec son texte) reste affichée tant qu'on ne la change pas.
    const courante = valeurDe(ligne);
    if (courante.startsWith(PREFIXE_AJOUTE) && !options.some((o) => o.value === courante)) {
      options.push({ value: courante, label: ligne.typeLibre });
    }
    return options;
  };

  /** Le nom d'un achat, tel qu'il se choisit dans la liste (ou son texte libre). */
  const nomDeLaLigne = (ligne: LigneAlimentForm) =>
    optionsAliments(ligne.activite || especeFacture, ligne).find((o) => o.value === valeurDe(ligne))?.label ??
    ligne.typeLibre;

  /** Ouvre le stock à la liste où corriger l'article de cet achat (aliments, matériel ou équipement). */
  const ouvrirStock = (ligne: LigneAlimentForm, espece: EspeceAnimale) =>
    router.push(
      ROUTES.stockDepuis(
        retour,
        estEquipement(ligne)
          ? SECTION_STOCK.EQUIPEMENT_CONSOMMABLE
          : estMateriel(ligne)
            ? SECTION_STOCK.MATERIEL
            : SECTION_STOCK.ALIMENTS,
        espece,
      ),
    );

  return { estEquipement, estMateriel, titreDeLaLigne, optionsAliments, nomDeLaLigne, ouvrirStock };
}

export type ChoixAliments = ReturnType<typeof useChoixAliments>;

interface Props {
  /** L'achat modifié (sa copie de travail : l'appelant la garde ou la jette). */
  ligne: LigneAlimentForm;
  onMaj: (patch: Partial<LigneAlimentForm>) => void;
  choix: ChoixAliments;
  /** L'espèce de la facture : celle de l'achat à défaut. */
  especeFacture: EspeceAnimale;
  /** Le taux proposé pour un achat qui n'en a pas. */
  tauxDefaut?: number;
  /** La dépense est offerte par le fournisseur : l'achat a son bouton « Cadeau ». */
  offerte?: boolean;
}

/**
 * Les champs d'un achat d'aliment : le cheptel concerné, la nature, l'article, la quantité, le taux de TVA, le prix HTVA et le TTC.
 * Utilisés par la fenêtre d'un achat, dans la fiche de la facture.
 */
export function ChampsLigneAlimentation({ ligne, onMaj, choix, especeFacture, tauxDefaut, offerte }: Props) {
  const estConditionne = TYPES_ALIMENT_CONDITIONNES.includes(ligne.type);
  const espece = ligne.activite || especeFacture;
  return (
    <View style={{ gap: 6 }}>
      <View>
        {/* Deux choix distincts : le cheptel concerné (l'espèce de l'achat) et la nature de l'achat (aliment, matériel, équipement). */}
        <SelectField<string>
          label={TEXTES.comptabilite.lignesAlimentationEditor.cheptelConcerne}
          value={espece}
          onChange={(v) =>
            onMaj({
              activite: v === especeFacture ? '' : (v as EspeceAnimale),
              // Un aliment d'office d'une autre espèce est remplacé ; un aliment ajouté au stock vaut pour toutes. Un matériel ne change pas de nature.
              ...(choix.estMateriel(ligne) || choix.estEquipement(ligne)
                ? {}
                : ligne.type === TYPE_ALIMENT.AUTRE || typesAlimentEspece(v as EspeceAnimale).includes(ligne.type)
                  ? {}
                  : { type: typesAlimentEspece(v as EspeceAnimale)[0] }),
            })
          }
          options={especesActives().map((e) => ({
            value: e as string,
            label: LABEL_ACTIVITE_COMPTABLE[e],
          }))}
        />
        <SelectField<string>
          label={TEXTES.comptabilite.lignesAlimentationEditor.nature}
          value={choix.estEquipement(ligne) ? CHOIX_EQUIPEMENT : choix.estMateriel(ligne) ? CHOIX_MATERIEL : CHOIX_ALIMENT}
          onChange={(v) =>
            onMaj(
              v === CHOIX_MATERIEL
                ? // Un matériel ne dépend d'aucun animal : on choisit ensuite le matériel dans la liste.
                  { materiel: true, equipement: false, type: TYPE_ALIMENT.AUTRE, typeLibre: '' }
                : v === CHOIX_EQUIPEMENT
                  ? { materiel: false, equipement: true, type: TYPE_ALIMENT.AUTRE, typeLibre: '' }
                  : // Redevenu un aliment, il prend l'aliment d'office de son cheptel.
                    {
                      materiel: false,
                      equipement: false,
                      ...(choix.estMateriel(ligne) || choix.estEquipement(ligne)
                        ? { type: typesAlimentEspece(espece as EspeceAnimale)[0], typeLibre: '' }
                        : {}),
                    },
            )
          }
          options={[
            {
              value: CHOIX_ALIMENT,
              label: TEXTES.stock.onglets.aliments,
              groupe: TEXTES.comptabilite.lignesAlimentationEditor.alimentation,
            },
            {
              value: CHOIX_MATERIEL,
              label: TEXTES.stock.onglets.materiel,
              groupe: TEXTES.comptabilite.lignesAlimentationEditor.investissement,
            },
            {
              value: CHOIX_EQUIPEMENT,
              label: TEXTES.stock.sections.materiel,
              groupe: TEXTES.comptabilite.lignesAlimentationEditor.consommables,
            },
          ]}
        />
      </View>
      <View>
        <SelectFieldEditable<string>
          label="Article"
          searchable
          placeholder={TEXTES.comptabilite.lignesAlimentationEditor.choixAliment}
          value={valeurDe(ligne)}
          onChange={(v) =>
            onMaj(
              v.startsWith(PREFIXE_AJOUTE)
                ? { type: TYPE_ALIMENT.AUTRE, typeLibre: v.slice(PREFIXE_AJOUTE.length) }
                : { type: v as TypeAliment, typeLibre: '' },
            )
          }
          options={choix.optionsAliments(espece, ligne)}
          onEdit={() => choix.ouvrirStock(ligne, espece)}
        />
      </View>
      <View style={commonStyles.rowFin}>
        {!estConditionne && (
          <View style={commonStyles.flex1}>
            <FormField
              label={choix.estMateriel(ligne) || choix.estEquipement(ligne) ? 'Quantité' : 'Quantité (kg)'}
              required
              value={ligne.quantiteKg}
              onChangeText={(v) => onMaj({ quantiteKg: v })}
              keyboardType="decimal-pad"
              placeholder={TEXTES.comptabilite.lignesAlimentationEditor.ex100}
            />
          </View>
        )}
        {/* Le taux de TVA de cet achat : il se saisit ligne par ligne ; le HTVA et le TTC s'en déduisent. */}
        <View style={commonStyles.flex1}>
          <SelectField<string>
            label={TEXTES.commun.general.tauxDeTva}
            value={String(ligne.tauxTva ?? tauxDefaut ?? '')}
            onChange={(v) => onMaj({ tauxTva: Number(v) || undefined })}
            options={OPTIONS_TAUX_TVA}
          />
        </View>
      </View>
      <ChampsHtvaTtc
        montant={ligne.montant}
        taux={ligne.tauxTva ?? tauxDefaut ?? 0}
        onMontant={(v) => onMaj({ montant: v })}
      />
      {parseDecimal(ligne.montant) > 0 && parseDecimal(ligne.quantiteKg) > 0 ? (
        <Text style={commonStyles.note}>
          {`Soit ${formatMontant(parseDecimal(ligne.montant) / parseDecimal(ligne.quantiteKg))} le kg.`}
        </Text>
      ) : null}
      {/* Dépense offerte : le bouton « Cadeau » de la ligne (actif d'office : elle compte 0 € ; désactivé, elle est facturée). */}
      {offerte ? (
        <BoutonCadeau
          actif={ligne.offert !== false}
          onChange={(actif) => onMaj({ offert: actif ? undefined : false })}
          ligne={TEXTES.comptabilite.nouvelleEcriture.cadeauLigne}
        />
      ) : null}

      {estConditionne && (
        <>
          <View style={commonStyles.rowFin}>
            <View style={commonStyles.flex1}>
              <FormField
                label={TEXTES.comptabilite.lignesAlimentationEditor.nombre}
                value={ligne.nombreUnitesConditionnement}
                onChangeText={(v) => onMaj({ nombreUnitesConditionnement: v })}
                keyboardType="decimal-pad"
                placeholder={TEXTES.comptabilite.lignesAlimentationEditor.ex3}
              />
            </View>
            <View style={commonStyles.flex1}>
              <SelectField
                label={TEXTES.commun.general.unite}
                value={ligne.uniteConditionnement}
                onChange={(v) => onMaj({ uniteConditionnement: v })}
                options={Object.entries(LABEL_UNITE_CONDITIONNEMENT).map(([value, label]) => ({
                  value: value as UniteConditionnement,
                  label,
                }))}
              />
            </View>
          </View>
          {ligne.nombreUnitesConditionnement ? (
            <Text style={commonStyles.note}>
              ≈{' '}
              {Math.round(
                parseDecimal(ligne.nombreUnitesConditionnement) * POIDS_UNITE_CONDITIONNEMENT[ligne.uniteConditionnement],
              )}{' '}
              {TEXTES.commun.general.kg}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

/**
 * Le prix HTVA et le prix TTC d'un achat : celui qu'on tape, l'autre s'en déduit au taux de TVA choisi. Le TTC reste enregistré.
 */
function ChampsHtvaTtc({
  montant,
  taux,
  onMontant,
}: {
  montant: string;
  taux: number;
  onMontant: (montant: string) => void;
}) {
  // Le HTVA tapé à la main reste affiché pendant la saisie : il n'est recalculé qu'à partir du TTC.
  const [htTape, setHtTape] = useState<string | null>(null);
  const ttc = parseDecimal(montant);
  const ht = ttc ? ttc / (1 + taux / 100) : 0;
  return (
    <>
      <FormField
        label="Prix HTVA (€)"
        value={htTape ?? (ht ? ht.toFixed(2).replace('.', ',') : '')}
        onChangeText={(v) => {
          setHtTape(v);
          onMontant(String(Math.round(parseDecimal(v) * (1 + taux / 100) * 100) / 100));
        }}
        keyboardType="decimal-pad"
        placeholder="ex: 10"
      />
      <FormField
        label="Prix TTC (€)"
        value={montant}
        onChangeText={(v) => {
          setHtTape(null);
          onMontant(v);
        }}
        keyboardType="decimal-pad"
        placeholder="ex: 11,30"
      />
    </>
  );
}
