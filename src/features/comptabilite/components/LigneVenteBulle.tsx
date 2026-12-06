import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { FormField } from '@/shared/components/FormField';
import { InfoModal } from '@/shared/components/InfoModal';
import { Interrupteur } from '@/shared/components/Interrupteur';
import { SelectField } from '@/shared/components/SelectField';
import { useFicheVente } from '@/features/comptabilite/hooks/useFicheVente';
import { AnimauxVendusEdition } from '@/features/comptabilite/components/AnimauxVendusEdition';
import { ChampTauxTva } from '@/features/comptabilite/components/ecriture/ChampTauxTva';
import { LotsVendusEdition } from '@/features/comptabilite/components/LotsVendusEdition';
import type { Vente } from '@/features/comptabilite/types';
import { CATEGORIE_VENTE } from '@/shared/constants/comptabilite';
import { activiteVente } from '@/features/comptabilite/utils/activite';
import { categoriesRecetteActivite } from '@/features/comptabilite/utils/recettes';
import { idsDesFromages } from '@/features/comptabilite/utils/ventes';
import { parseDecimal } from '@/shared/utils/nombres';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { LABEL_CATEGORIE_RECETTE } from '@/shared/textes/libelles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  /** Le produit vendu de la facture : sa fenêtre le modifie (produit, quantité, prix, TVA, lots, animaux). */
  venteId: string;
  onFermer: () => void;
  /** Le produit est enregistré : la facture se relit. */
  onEnregistre: () => void;
}

/**
 * La fenêtre d'un produit vendu d'une facture : son produit (sa catégorie de recette), sa quantité, son prix TTC, sa TVA, sa précision,
 * ses numéros de lot et ses animaux. Elle enregistre comme la fiche de vente (stock et animaux compris). L'en-tête de la facture (client,
 * date, numéro) se modifie avec son crayon.
 */
export function LigneVenteBulle({ venteId, onFermer, onEnregistre }: Props) {
  const fiche = useFicheVente(venteId);
  /** La marge du bas du téléphone : les boutons de la fenêtre restent au-dessus de la barre de navigation. */
  const { bottom } = useSafeAreaInsets();
  const { form } = fiche;
  const T = TEXTES.comptabilite.nouvelleEcriture;

  if (!form) return null;

  const categories = categoriesRecetteActivite(activiteVente(form)).map((c) => ({
    value: c as string,
    label: LABEL_CATEGORIE_RECETTE[c],
  }));

  const valider = async () => {
    const ok = await fiche.enregistrerModifications(false);
    if (ok) {
      onEnregistre();
      onFermer();
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={onFermer}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[commonStyles.title, { flex: 1 }]}>{TEXTES.commun.general.vente}</Text>
        </View>

        <Card style={commonStyles.gap10}>
          <SelectField<string>
            label={TEXTES.comptabilite.factureLecture.categorieDeRecetteDeuxPoints.replace(/\s*:\s*$/, '')}
            value={form.categorie}
            options={categories}
            onChange={(c) => fiche.changerCategorie(c as Vente['categorie'])}
          />
          {form.categorie !== CATEGORIE_VENTE.VIANDE ? (
            <FormField
              label={TEXTES.comptabilite.ficheVente.quantiteDeuxPoints.replace(/\s*:\s*$/, '')}
              value={String(form.quantite).replace('.', ',')}
              onChangeText={(v) => fiche.setForm({ ...form, quantite: parseDecimal(v) })}
              keyboardType="decimal-pad"
            />
          ) : null}
          {/* Ligne offerte (un cadeau au client) : elle compte 0 €, ses animaux et produits sortent quand même du stock. */}
          <Interrupteur
            label={T.offert}
            value={!!form.offert}
            onChange={(offert) => fiche.setForm({ ...form, offert: offert ? true : undefined })}
          />
          <FormField
            label="Prix TTC (€)"
            value={form.offert ? '0,00' : fiche.montantTexte}
            onChangeText={fiche.changerMontant}
            editable={!form.offert}
            style={form.offert ? commonStyles.verrouille : undefined}
            keyboardType="decimal-pad"
          />
          <ChampTauxTva
            value={form.tauxTva !== undefined ? String(form.tauxTva) : ''}
            onChange={(taux) => fiche.setForm({ ...form, tauxTva: Number(taux) || undefined })}
            ttc={parseDecimal(fiche.montantTexte)}
          />
          <FormField
            label={T.detailDeLaVente}
            value={form.precision ?? ''}
            onChangeText={(precision) => fiche.setForm({ ...form, precision: precision || undefined })}
          />
        </Card>

        <LotsVendusEdition
          vente={form}
          venteId={form.id}
          ids={idsDesFromages(form)}
          onChange={(ids) =>
            fiche.setForm({
              ...form,
              fromages: ids.length > 0 ? ids.join(';') : undefined,
              quantite: ids.length > 0 ? ids.length : form.quantite,
            })
          }
        />

        <AnimauxVendusEdition form={form} onChange={fiche.setForm} />
      </ScrollView>

      <View style={[commonStyles.row, { padding: 16, paddingBottom: 16 + bottom }]}>
        <Button style={commonStyles.flex1} variant="secondary" label={TEXTES.commun.general.annuler} onPress={onFermer} />
        <Button style={commonStyles.flex1} label={TEXTES.commun.general.enregistrer} onPress={valider} />
      </View>

      <InfoModal
        visible={!!fiche.erreur}
        title={fiche.erreur?.titre ?? ''}
        message={fiche.erreur?.message}
        onClose={() => fiche.setErreur(null)}
      />
    </Modal>
  );
}
