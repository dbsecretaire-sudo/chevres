import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { FormField } from '@/shared/components/FormField';
import { SelectField } from '@/shared/components/SelectField';
import type { LigneRecette } from '@/features/comptabilite/types';
import { OPTIONS_TAUX_TVA, totauxFacture } from '@/features/comptabilite/utils/tva';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { formatMontant } from '@/shared/utils/dates';
import { generateId } from '@/shared/utils/id';
import { parseDecimal } from '@/shared/utils/nombres';
import { TEXTES } from '@/shared/textes';

/** Le taux de la prestation en texte (« 5.5 »), à défaut celui de la facture ; vide s'il n'y en a pas. */
const tauxDeLigne = (ligne: LigneRecette, tauxFacture?: number): string => {
  const taux = ligne.tauxTva ?? tauxFacture;
  return taux !== undefined ? String(taux) : '';
};

interface Props {
  lignes: LigneRecette[];
  onChange: (lignes: LigneRecette[]) => void;
  /** Le taux de TVA de la facture (pour le total HTVA et la TVA). */
  tauxTva?: number;
}

/**
 * Les prestations d'une facture de services (ou d'une autre recette), comme à la création : une carte avec une ligne par prestation
 * (libellé et montant TTC), le « + » en ajoute une, un appui sur une ligne la modifie dans sa fenêtre, puis les totaux.
 */
export function LignesRecetteEditor({ lignes, onChange, tauxTva }: Props) {
  const T = TEXTES.comptabilite.nouvelleEcriture;
  const [ouverte, setOuverte] = useState<string | null>(null);
  const ligne = lignes.find((l) => l.id === ouverte);
  // Chaque prestation a son taux (sinon celui de la facture) : le HTVA et la TVA se calculent ligne par ligne.
  const totaux = totauxFacture(
    lignes.map((l) => ({ montant: l.montant, taux: l.tauxTva })),
    tauxTva,
  );
  const total = totaux.ttc;
  const tva = totaux.tva;

  const changer = (id: string, changement: Partial<LigneRecette>) =>
    onChange(lignes.map((l) => (l.id === id ? { ...l, ...changement } : l)));

  return (
    <>
      <Card style={commonStyles.gap6}>
        <View style={commonStyles.rowBetweenTight}>
          <Text style={commonStyles.cardTitle}>{T.produitsFacture}</Text>
          <Pressable
            onPress={() => {
              const nouvelle: LigneRecette = { id: generateId(), libelle: '', montant: 0, tauxTva };
              onChange([...lignes, nouvelle]);
              setOuverte(nouvelle.id);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={T.ajouterPrestation}
          >
            <Ionicons name="add-circle" size={30} color={colors.primary} />
          </Pressable>
        </View>
        {lignes.map((l) => (
          <Pressable key={l.id} onPress={() => setOuverte(l.id)} accessibilityRole="button">
            <View style={commonStyles.rowBetweenTight}>
              <Text style={commonStyles.line}>{l.libelle.trim() || T.libellePrestation}</Text>
              <Text style={commonStyles.valueText}>{`${formatMontant(l.montant)} TTC`}</Text>
            </View>
          </Pressable>
        ))}
        <View style={commonStyles.separateur} />
        <View style={commonStyles.rowBetweenTight}>
          <Text style={commonStyles.muted}>{T.totalHtva}</Text>
          <Text style={commonStyles.muted}>{formatMontant(totaux.htva)}</Text>
        </View>
        <View style={commonStyles.rowBetweenTight}>
          <Text style={commonStyles.muted}>{T.tva}</Text>
          <Text style={commonStyles.muted}>{formatMontant(tva)}</Text>
        </View>
        <View style={commonStyles.rowBetweenTight}>
          <Text style={commonStyles.cardTitle}>{T.totalFacture}</Text>
          <Text style={commonStyles.cardTitle}>{formatMontant(total)}</Text>
        </View>
      </Card>

      {/* La fenêtre d'une prestation : son libellé et son montant TTC. */}
      <Modal visible={!!ligne} animationType="slide" onRequestClose={() => setOuverte(null)}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
          {ligne ? (
            <>
              <Text style={commonStyles.title}>{T.detailPrestation}</Text>
              <FormField
                label={T.libellePrestation}
                required
                value={ligne.libelle}
                onChangeText={(libelle) => changer(ligne.id, { libelle })}
                placeholder={T.libellePrestationAide}
              />
              <FormField
                label={T.totalTtcDeLaLigne}
                required
                value={String(ligne.montant).replace('.', ',')}
                onChangeText={(texte) => changer(ligne.id, { montant: parseDecimal(texte) })}
                keyboardType="decimal-pad"
              />
              <SelectField<string>
                label={TEXTES.commun.general.tauxDeTva}
                value={tauxDeLigne(ligne, tauxTva)}
                options={OPTIONS_TAUX_TVA}
                onChange={(taux) => changer(ligne.id, { tauxTva: Number(taux) })}
              />
              <View style={commonStyles.row}>
                <Button
                  style={commonStyles.flex1}
                  variant="secondary"
                  label={TEXTES.commun.general.supprimer}
                  onPress={() => {
                    onChange(lignes.filter((x) => x.id !== ligne.id));
                    setOuverte(null);
                  }}
                />
                <Button style={commonStyles.flex1} label={T.ok} onPress={() => setOuverte(null)} />
              </View>
            </>
          ) : null}
        </ScrollView>
      </Modal>
    </>
  );
}
