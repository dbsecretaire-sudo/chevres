import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/shared/components/Button';
import { FormField } from '@/shared/components/FormField';
import { ChampFourniture } from '@/features/comptabilite/components/ChampFourniture';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChampTauxTva } from '@/features/comptabilite/components/ecriture/ChampTauxTva';
import { derniereBoucle, estArticleBoucle, estBoucleNumerotee } from '@/features/stock/services/boucles';
import type { LigneProductionForm } from '@/features/comptabilite/forms/lignesProduction';
import { parseDecimal } from '@/shared/utils/nombres';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.comptabilite.lignesProductionEditor;

interface Props {
  /** La fourniture modifiée : la fenêtre travaille sur une copie, qui ne s'enregistre qu'au « OK ». */
  ligne: LigneProductionForm;
  /** Le rang de la fourniture dans la facture (le titre : « Fourniture 2 »). */
  numero: number;
  /** Le taux de TVA de la facture, pour une fourniture qui n'en a pas. */
  tauxParDefaut?: number;
  onValider: (ligne: LigneProductionForm) => void;
  /** Retire la fourniture de la facture (absent pour une fourniture qu'on vient d'ajouter). */
  onSupprimer?: () => void;
  /** Ferme la fenêtre sans rien enregistrer. */
  onFermer: () => void;
}

/**
 * La fenêtre d'une fourniture d'un achat de production : son article, sa quantité, son montant TTC et son taux de TVA. Rien d'autre :
 * ni le numéro de la facture, ni sa catégorie, ni les autres fournitures.
 */
export function LigneProductionBulle({ ligne, numero, tauxParDefaut, onValider, onSupprimer, onFermer }: Props) {
  const [brouillon, setBrouillon] = useState<LigneProductionForm>(ligne);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  /** La marge du bas du téléphone : les boutons en bas de la fenêtre restent au-dessus de la barre de navigation. */
  const { bottom } = useSafeAreaInsets();
  const maj = (patch: Partial<LigneProductionForm>) => setBrouillon((b) => ({ ...b, ...patch }));
  const boucles = estArticleBoucle(brouillon.article);
  const numerotee = estBoucleNumerotee(brouillon.article);
  const quantite = parseDecimal(brouillon.quantite);
  const dernier =
    numerotee && brouillon.bouclesDebut && quantite ? derniereBoucle(brouillon.bouclesDebut, quantite) : undefined;

  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 16 + bottom, gap: 12 }}>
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
          <Text style={[commonStyles.title, { flex: 1 }]}>{T.fournitureValeur(numero)}</Text>
        </View>

        <ChampFourniture
          libelle={T.fournitureValeur(numero)}
          value={brouillon.article}
          onChange={(article) =>
            maj({
              article,
              ...(article ? {} : { quantite: '' }),
              ...(estBoucleNumerotee(article) ? {} : { bouclesDebut: '' }),
            })
          }
        />
        {brouillon.article ? (
          <FormField
            label={T.quantiteCourt}
            value={brouillon.quantite}
            onChangeText={(v) => {
              if (!(boucles ? /^\d*$/ : /^\d*[.,]?\d*$/).test(v)) return;
              maj({ quantite: v });
            }}
            keyboardType={boucles ? 'number-pad' : 'decimal-pad'}
            placeholder={T.ex100}
          />
        ) : null}
        <FormField
          label={T.montantTtcCourt}
          value={brouillon.montant}
          onChangeText={(montant) => maj({ montant })}
          keyboardType="decimal-pad"
          placeholder={T.ex120}
        />
        <ChampTauxTva
          value={brouillon.tauxTva ?? (tauxParDefaut !== undefined ? String(tauxParDefaut) : '')}
          onChange={(tauxTva) => maj({ tauxTva })}
          ttc={parseDecimal(brouillon.montant)}
        />
        {numerotee ? (
          <>
            <FormField
              label={T.premiereBoucle}
              required
              value={brouillon.bouclesDebut}
              onChangeText={(v) => maj({ bouclesDebut: v.trim() })}
            />
            <Text style={commonStyles.note}>{dernier ? T.derniereBoucle(dernier) : T.premiereBoucleAide}</Text>
          </>
        ) : null}

        <View style={commonStyles.row}>
          {onSupprimer ? (
            <Button
              style={commonStyles.flex1}
              variant="secondary"
              label={TEXTES.commun.general.supprimer}
              onPress={() => setConfirmerSuppression(true)}
            />
          ) : null}
          <Button style={commonStyles.flex1} label={TEXTES.comptabilite.nouvelleEcriture.ok} onPress={() => onValider(brouillon)} />
        </View>
        <ConfirmModal
          visible={confirmerSuppression}
          title="Supprimer cette fourniture ?"
          message="La fourniture sera retirée de la facture."
          confirmLabel={TEXTES.commun.general.supprimer}
          onCancel={() => setConfirmerSuppression(false)}
          onConfirm={() => {
            setConfirmerSuppression(false);
            onSupprimer?.();
          }}
        />
      </ScrollView>
    </Modal>
  );
}
