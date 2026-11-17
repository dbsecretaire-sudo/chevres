import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/shared/components/Button';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import type { LigneAlimentForm } from '@/features/comptabilite/forms/lignesAlimentation';
import type { EspeceAnimale } from '@/shared/dictionnaire/animaux';
import { TEXTES } from '@/shared/textes';
import { ChampsLigneAlimentation, useChoixAliments } from '@/features/comptabilite/components/ChampsLigneAlimentation';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  /** L'achat modifié : la fenêtre travaille sur une copie, qui ne s'enregistre qu'au « Valider ». */
  ligne: LigneAlimentForm;
  /** Le rang de l'achat dans la facture (« Article 2 »). */
  numero: number;
  /** L'espèce de la facture. */
  especeFacture: EspeceAnimale;
  /** Le taux de TVA de la facture, pour un achat qui n'en a pas. */
  tauxDefaut?: number;
  offerte?: boolean;
  /** Ce qui identifie la facture (le fournisseur, le numéro). */
  sousTitre?: string;
  onValider: (ligne: LigneAlimentForm) => void;
  /** Retire l'achat de la facture (absent pour un achat qu'on vient d'ajouter). */
  onSupprimer?: () => void;
  /** Ferme la fenêtre sans rien enregistrer. */
  onFermer: () => void;
}

/**
 * La fenêtre d'un achat d'alimentation : son cheptel, sa nature, son article, sa quantité, son taux de TVA et ses prix. Rien d'autre :
 * ni le numéro de la facture, ni sa catégorie, ni les autres achats.
 */
export function LigneAlimentationBulle({
  ligne,
  numero,
  especeFacture,
  tauxDefaut,
  offerte,
  sousTitre,
  onValider,
  onSupprimer,
  onFermer,
}: Props) {
  const [brouillon, setBrouillon] = useState<LigneAlimentForm>(ligne);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const choix = useChoixAliments(especeFacture);
  /** La marge du bas du téléphone : les boutons de la fenêtre restent au-dessus de la barre de navigation. */
  const { bottom } = useSafeAreaInsets();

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
          <View style={{ flex: 1 }}>
            <Text style={commonStyles.title}>{choix.nomDeLaLigne(brouillon) || `Article ${numero}`}</Text>
            {sousTitre ? <Text style={commonStyles.muted}>{sousTitre}</Text> : null}
          </View>
        </View>

        <ChampsLigneAlimentation
          ligne={brouillon}
          onMaj={(patch) => setBrouillon((b) => ({ ...b, ...patch }))}
          choix={choix}
          especeFacture={especeFacture}
          tauxDefaut={tauxDefaut}
          offerte={offerte}
        />

        {onSupprimer ? (
          <Pressable accessibilityRole="button" onPress={() => setConfirmerSuppression(true)}>
            <Text style={{ color: colors.danger, textDecorationLine: 'underline', textAlign: 'center' }}>
              Supprimer cet article
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <View style={[commonStyles.row, { padding: 16, paddingBottom: 16 + bottom }]}>
        <Button style={commonStyles.flex1} variant="secondary" label={TEXTES.commun.general.annuler} onPress={onFermer} />
        <Button style={commonStyles.flex1} label="Valider" onPress={() => onValider(brouillon)} />
      </View>
      <ConfirmModal
        visible={confirmerSuppression}
        title="Supprimer cet article ?"
        message="L'article sera retiré de la facture."
        confirmLabel={TEXTES.commun.general.supprimer}
        onCancel={() => setConfirmerSuppression(false)}
        onConfirm={() => {
          setConfirmerSuppression(false);
          onSupprimer?.();
        }}
      />
    </Modal>
  );
}
