import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from '@/shared/components/Button';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/shared/components/Card';
import { colors } from '@/shared/theme/colors';
import { parseDecimal } from '@/shared/utils/nombres';
import { commonStyles } from '@/shared/styles/commonStyles';
import { ligneAlimentVide, type LigneAlimentForm } from '@/features/comptabilite/forms/lignesAlimentation';
import { typesAlimentEspece } from '@/features/comptabilite/utils/alimentation';
import type { ActiviteComptable } from '@/features/comptabilite/types';
import { ACTIVITE_COMMUNE } from '@/shared/constants/etablissements';
import { especeCourante } from '@/shared/dictionnaire/animaux';
import { TEXTES } from '@/shared/textes';
import { formatMontant } from '@/shared/utils/dates';
import { ChampsLigneAlimentation, useChoixAliments } from '@/features/comptabilite/components/ChampsLigneAlimentation';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  lignes: LigneAlimentForm[];
  onChange: (lignes: LigneAlimentForm[]) => void;
  /** Activité de la facture : le cheptel des lignes qui n'en précisent pas (et qui fixe leurs aliments). */
  activite: ActiviteComptable;
  /** La dépense est offerte par le fournisseur : chaque ligne a son bouton « Cadeau ». */
  offerte?: boolean;
  /** Le taux proposé pour un nouvel achat (celui de la facture) ; chaque achat garde le sien. */
  tauxDefaut?: number;
  /** Ce qui identifie la facture sous le titre d'un achat (le client, le numéro de facture). */
  sousTitre?: string;
  /** L'achat qu'on vient d'ajouter : sa fenêtre s'ouvre tout de suite, et Annuler le retire. */
  ligneOuverte?: string;
}

/**
 * Carte « Détail par aliment » : une facture d'alimentation peut regrouper plusieurs aliments. Chaque aliment se choisit
 * (avec recherche) dans la liste du stock — ceux d'office de l'espèce, puis ceux qu'on y a ajoutés ; le crayon mène au
 * stock et la liste s'y met à jour.
 */
export function LignesAlimentationEditor({ lignes, onChange, activite, offerte, tauxDefaut, sousTitre, ligneOuverte }: Props) {
  const especeFacture = activite === ACTIVITE_COMMUNE ? especeCourante() : activite;
  const choix = useChoixAliments(especeFacture);
  /** La marge du bas du téléphone : les boutons de la fenêtre restent au-dessus de la barre de navigation. */
  const { bottom } = useSafeAreaInsets();
  /** L'achat dont la fiche est ouverte (un appui sur sa carte, ou la ligne ajoutée) ; les autres restent réduits à leur carte. */
  const [ouverte, setOuverte] = useState<string | null>(ligneOuverte ?? null);
  /** Les achats tels qu'ils étaient à l'ouverture de la fiche : Annuler les y remet (sans la ligne qu'on vient d'ajouter). */
  const [avantOuverture, setAvantOuverture] = useState<LigneAlimentForm[] | null>(
    ligneOuverte ? lignes.filter((l) => l.key !== ligneOuverte) : null,
  );
  const fermer = (annuler: boolean) => {
    if (annuler && avantOuverture) onChange(avantOuverture);
    setOuverte(null);
    setAvantOuverture(null);
  };
  /** Un article en attente de la confirmation de sa suppression. */
  const [suppressionEnAttente, setSuppressionEnAttente] = useState<{ key: string; nom: string } | null>(null);

  const maj = (key: string, patch: Partial<LigneAlimentForm>) =>
    onChange(lignes.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const supprimer = (key: string) =>
    onChange(lignes.length > 1 ? lignes.filter((l) => l.key !== key) : lignes);

  /** Le détail d'un achat sur sa carte : la quantité, le montant TTC et le taux de TVA. */
  const detailDeLaLigne = (ligne: LigneAlimentForm) => {
    const montant = parseDecimal(ligne.montant);
    const taux = ligne.tauxTva ?? tauxDefaut;
    return [
      ligne.quantiteKg ? `${ligne.quantiteKg} kg` : '',
      montant ? `${formatMontant(montant)} TTC` : '',
      taux ? `TVA ${taux} %` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };

  return (
    <>
    <Card style={commonStyles.gap10}>
      <View style={commonStyles.rowSpaceBetween}>
        <Text style={commonStyles.lineBold}>
          {TEXTES.comptabilite.lignesAlimentationEditor.detailParAliment}
        </Text>
        <Pressable
          style={commonStyles.boutonPastille}
          onPress={() =>
            onChange([...lignes, { ...ligneAlimentVide(typesAlimentEspece(especeFacture)[0]), tauxTva: tauxDefaut }])
          }
        >
          <Ionicons name="add-circle" size={28} color={colors.ajout} />
        </Pressable>
      </View>

      {lignes.map((ligne, index) => (
        <View key={ligne.key} style={commonStyles.gap8}>
          {/* L'achat est une carte : son nom, et son détail dessous. Un appui ouvre la fiche de l'achat. */}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setAvantOuverture(lignes);
              setOuverte(ligne.key);
            }}
            style={{
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 12,
              backgroundColor: colors.surface,
              gap: 4,
            }}
          >
            <Text style={commonStyles.lineSemiBold}>
              {choix.nomDeLaLigne(ligne) || choix.titreDeLaLigne(ligne)(index + 1)}
            </Text>
            {detailDeLaLigne(ligne) ? <Text style={commonStyles.note}>{detailDeLaLigne(ligne)}</Text> : null}
          </Pressable>
          <Modal visible={ouverte === ligne.key} animationType="slide" onRequestClose={() => fermer(true)}>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retour"
                  onPress={() => fermer(false)}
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
                  <Text style={commonStyles.title}>{choix.nomDeLaLigne(ligne) || `Article ${index + 1}`}</Text>
                  {sousTitre ? <Text style={commonStyles.muted}>{sousTitre}</Text> : null}
                </View>
              </View>
              <ChampsLigneAlimentation
                ligne={ligne}
                onMaj={(patch) => maj(ligne.key, patch)}
                choix={choix}
                especeFacture={especeFacture}
                tauxDefaut={tauxDefaut}
                offerte={offerte}
              />
              {/* Un seul article ne se supprime pas : le lien n'apparaît qu'à partir du deuxième. */}
              {lignes.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSuppressionEnAttente({ key: ligne.key, nom: choix.nomDeLaLigne(ligne) || 'cet article' })}
                >
                  <Text style={{ color: colors.danger, textDecorationLine: 'underline', textAlign: 'center' }}>
                    Supprimer cet article
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
            <View style={[commonStyles.row, { padding: 16, paddingBottom: 16 + bottom }]}>
              <Button
                style={commonStyles.flex1}
                variant="secondary"
                label={TEXTES.commun.general.annuler}
                onPress={() => fermer(true)}
              />
              <Button style={commonStyles.flex1} label="Valider" onPress={() => fermer(false)} />
            </View>
          </Modal>
        </View>
      ))}
    </Card>
    <ConfirmModal
      visible={!!suppressionEnAttente}
      title="Supprimer cet article ?"
      message={`« ${suppressionEnAttente?.nom ?? ''} » sera retiré de la facture.`}
      confirmLabel={TEXTES.commun.general.supprimer}
      onCancel={() => setSuppressionEnAttente(null)}
      onConfirm={() => {
        const attente = suppressionEnAttente;
        setSuppressionEnAttente(null);
        if (attente) {
          supprimer(attente.key);
          fermer(false);
        }
      }}
    />
    </>
  );
}
