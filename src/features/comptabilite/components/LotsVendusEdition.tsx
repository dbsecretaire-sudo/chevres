import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/shared/components/Card';
import { SelectModalMultiple } from '@/shared/components/SelectModalMultiple';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { lireArchiveStock } from '@/features/stock/repository';
import { articleDeLaVente, lotsAChoisir } from '@/features/stock/services/lots';
import type { ArchiveStock } from '@/features/stock/types';
import type { Vente } from '@/features/comptabilite/types';
import { colors } from '@/shared/theme/colors';
import { formatDateShortFR } from '@/shared/utils/dates';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.comptabilite.nouvelleEcriture;

/** Le nombre qui termine un n° de lot (« 12 » pour « 12 » ou « F12 ») : de quoi choisir une plage de lots. */
const numeroDuLot = (numero: string | undefined): number | undefined => {
  const chiffres = /(\d+)$/.exec(numero ?? '');
  return chiffres ? Number(chiffres[1]) : undefined;
};

interface Props {
  /** Ce que la vente vend : un fromage (son type) ou de la charcuterie (son détail). */
  vente: Pick<Vente, 'categorie' | 'typeFromage' | 'typeFromageLibre' | 'precision' | 'activite'>;
  /** La vente qu'on modifie : ses lots restent proposés (ils sont à elle). */
  venteId?: string;
  /** Les lots vendus. */
  ids: string[];
  onChange: (ids: string[]) => void;
}

/**
 * Les produits d'une vente de fromage ou de charcuterie, désignés un par un par leur numéro de lot (comme les animaux d'une vente
 * d'animaux) quand le stock de ce produit a des lots : obligatoires (étoile rouge), on en ajoute avec le + et on en retire avec la
 * croix. Le nombre de produits de la vente est leur nombre. Rien quand le produit n'a pas de lot en stock.
 */
export function LotsVendusEdition({ vente, venteId, ids, onChange }: Props) {
  const [archive, setArchive] = useState<ArchiveStock | null>(null);
  const [ouvert, setOuvert] = useState(false);
  /** Un ajout ou un retrait de lot attend la confirmation de l'utilisateur. */
  const [aConfirmer, setAConfirmer] = useState<{ message: string; action: () => void } | null>(null);
  const demander = (message: string, action: () => void) => setAConfirmer({ message, action });

  useFocusEffect(
    useCallback(() => {
      lireArchiveStock().then(setArchive);
    }, []),
  );

  const article = archive ? articleDeLaVente(vente, archive) : undefined;
  const lots = archive && article ? lotsAChoisir(archive, article, venteId) : [];
  const choisis = lots.filter((l) => ids.includes(l.id));
  const proposes = lots.filter((l) => !ids.includes(l.id));
  // Pas de lot (stock saisi à la main) : la vente se fait par quantité, comme avant.
  if (lots.length === 0 && ids.length === 0) return null;

  return (
    <View style={commonStyles.gap6}>
      <View style={commonStyles.rowSpaceBetween}>
        <Text style={commonStyles.lineSemiBold}>
          {T.lotsVendus}
          <Text style={commonStyles.required}> *</Text>
        </Text>
        <Pressable
          style={commonStyles.boutonPastille}
          onPress={() => setOuvert(true)}
          accessibilityLabel={T.ajouterUnLot}
        >
          <Ionicons name="add-circle" size={28} color={colors.ajout} />
        </Pressable>
      </View>
      {choisis.length > 0 ? (
        <Card style={commonStyles.gap10}>
          {choisis.map((lot) => (
            <View key={lot.id} style={commonStyles.rowSpaceBetween}>
              <Text style={commonStyles.valueText}>
                {lot.numero} · {formatDateShortFR(lot.dateFabrication)}
              </Text>
              <Pressable
                onPress={() =>
                  demander(`Retirer le lot ${lot.numero} de la vente ?`, () => onChange(ids.filter((id) => id !== lot.id)))
                }
                hitSlop={8}
                accessibilityLabel={T.retirerLot}
              >
                <Ionicons name="close-circle" size={22} color={colors.danger} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}
      {/* On coche plusieurs produits d'un coup (ou une plage de n° de lot), puis on les ajoute ensemble. */}
      <SelectModalMultiple<string>
        visible={ouvert}
        titre={T.lotsVendus}
        options={proposes.map((l) => ({
          value: l.id,
          label: `${l.numero} · ${formatDateShortFR(l.dateFabrication)}`,
        }))}
        libelleValider={T.ajouterLesLots}
        onValider={(nouveaux) => {
          if (nouveaux.length === 0) return;
          demander(`Ajouter ${nouveaux.length} lot(s) à la vente ?`, () => onChange([...ids, ...nouveaux]));
        }}
        onClose={() => setOuvert(false)}
        numeroDe={(id) => numeroDuLot(proposes.find((l) => l.id === id)?.numero)}
      />
      <ConfirmModal
        visible={!!aConfirmer}
        title="Confirmer la modification"
        message={aConfirmer?.message ?? ''}
        confirmLabel={TEXTES.commun.general.confirmer}
        onCancel={() => setAConfirmer(null)}
        onConfirm={() => {
          const action = aConfirmer?.action;
          setAConfirmer(null);
          action?.();
        }}
      />
    </View>
  );
}
