import { Text } from 'react-native';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { formatDateFR } from '@/shared/utils/dates';
import type { Vente } from '@/features/comptabilite/types';
import {
  CATEGORIES_VENTE_ANIMAUX,
  CATEGORIES_VENTE_VIANDE,
  CATEGORIE_VENTE,
  TYPE_FROMAGE,
} from '@/shared/constants/comptabilite';
import { COMPTE_PAR_RECETTE } from '@/shared/constants/planComptable';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { LABEL_ACTIVITE_COMPTABLE, LABEL_TYPE_FROMAGE } from '@/shared/textes/libelles';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import { nomCircuit } from '@/features/settings/services/listesDeChoix';
import { libelleCategorieVente, venteADeclarer } from '@/features/comptabilite/utils/ventes';
import { activiteVente } from '@/features/comptabilite/utils/activite';
import { plusieursEspeces } from '@/shared/dictionnaire/animaux';

/** « 12 L », « 2 têtes », « 6 piece »… selon le produit vendu. */
export function libelleQuantite(v: Vente): string {
  if (v.categorie === CATEGORIE_VENTE.LAIT) return `${v.quantite} L`;
  if ((CATEGORIES_VENTE_ANIMAUX as readonly string[]).includes(v.categorie)) {
    return `${v.quantite} ${v.quantite > 1 ? TEXTES.comptabilite.ficheVente.tetes : TEXTES.comptabilite.ficheVente.tete}`;
  }
  if (v.categorie === CATEGORIE_VENTE.OEUFS) return `${v.quantite} ${TEXTES.comptabilite.ficheVente.oeufs}`;
  return `${v.quantite} ${v.unite}`;
}

/** Fiche d'une vente de production en lecture seule. */
export function VenteLecture({
  vente,
  onModifier,
  surLeLot,
}: {
  vente: Vente;
  onModifier: () => void;
  /** Une vente de viande d'un jour d'abattage : le bouton qui ouvre le lot (la vente se modifie alors depuis le menu de la fiche). */
  surLeLot?: () => void;
}) {
  const { settings } = useAppSettings();
  const compte = COMPTE_PAR_RECETTE[vente.categorie];
  const T = TEXTES.comptabilite.factureDeVente;
  return (
    <>
      {/* La même présentation que la facture : l'en-tête (client, date, numéro, total), puis le détail de la vente. */}
      <Card style={commonStyles.gap6}>
        <Text style={commonStyles.valueText}>{`${T.client} : ${vente.client?.trim() || '—'}`}</Text>
        <Text style={commonStyles.valueText}>{`${T.date} : ${formatDateFR(vente.date)}`}</Text>
        {vente.numeroFacture ? (
          <Text style={commonStyles.valueText}>{`${T.numero} ${vente.numeroFacture}`}</Text>
        ) : null}
        <Text style={commonStyles.lineBold}>{`${T.total} : ${(vente.prix ?? 0).toFixed(2)} €`}</Text>
      </Card>
      <Card style={commonStyles.gap6}>
        {plusieursEspeces() ? (
          <Text style={commonStyles.line}>
            {TEXTES.comptabilite.activite.activiteDeuxPoints}
            {LABEL_ACTIVITE_COMPTABLE[activiteVente(vente)]}
          </Text>
        ) : null}
        <Text style={commonStyles.line}>{`${TEXTES.comptabilite.ficheVente.produitDeuxPoints}${libelleCategorieVente(vente)}`}</Text>
        {vente.categorie === CATEGORIE_VENTE.FROMAGE && vente.typeFromage ? (
          <Text style={commonStyles.line}>
            {TEXTES.comptabilite.nouvelleEcriture.typeDeFromage} :{' '}
            {vente.typeFromage === TYPE_FROMAGE.AUTRE && vente.typeFromageLibre
              ? vente.typeFromageLibre
              : LABEL_TYPE_FROMAGE[vente.typeFromage]}
          </Text>
        ) : null}
        {vente.reajustement ? (
          <Text style={commonStyles.line}>{TEXTES.comptabilite.nouvelleEcriture.reajustement}</Text>
        ) : (CATEGORIES_VENTE_VIANDE as readonly string[]).includes(vente.categorie) ? null : (
          <Text style={commonStyles.line}>
            {TEXTES.comptabilite.ficheVente.quantiteDeuxPoints}
            {libelleQuantite(vente)}
          </Text>
        )}
        {(CATEGORIES_VENTE_ANIMAUX as readonly string[]).includes(vente.categorie) &&
        vente.poidsKg !== undefined ? (
          <Text style={commonStyles.line}>
            {TEXTES.comptabilite.ficheVente.poidsDeuxPoints}
            {vente.poidsKg} {TEXTES.commun.general.kg}
          </Text>
        ) : null}
        {vente.precision ? (
          <Text style={commonStyles.line}>
            {TEXTES.comptabilite.nouvelleEcriture.detailDeLaVente} : {vente.precision}
          </Text>
        ) : null}
        {vente.fraisAbattoir ? (
          <Text style={commonStyles.note}>
            {TEXTES.comptabilite.nouvelleEcriture.fraisAbattoirLecture(`${vente.fraisAbattoir.toFixed(2)} €`)}
          </Text>
        ) : null}
        <Text style={commonStyles.line}>{TEXTES.comptabilite.ficheVente.declaree(venteADeclarer(vente))}</Text>
        {vente.payee === false ? (
          <Text style={commonStyles.line}>
            {vente.echeance
              ? TEXTES.comptabilite.tresorerie.paiement.enAttente(formatDateFR(vente.echeance))
              : TEXTES.comptabilite.tresorerie.paiement.enAttenteSansDate}
          </Text>
        ) : null}
        {vente.circuit ? (
          <Text style={commonStyles.line}>
            {TEXTES.commercial.circuit.deLaVente(
              nomCircuit(vente.circuit, settings.exploitation?.listesPerso?.circuitsVente),
            )}
          </Text>
        ) : null}
        <Text style={commonStyles.line}>
          {TEXTES.commun.general.comptePcgDeuxPoints}
          {compte.numero} — {compte.libelle}
        </Text>
      </Card>
      {/* Une vente de viande d'un lot : son bouton ouvre le lot ; les autres ventes se modifient depuis le menu. */}
      {surLeLot ? (
        <Button label={TEXTES.comptabilite.ficheVente.voirLesDetailsDuLot} variant="secondary" onPress={surLeLot} />
      ) : null}
    </>
  );
}
