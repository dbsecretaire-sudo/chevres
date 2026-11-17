import { useCallback, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Button } from '@/shared/components/Button';
import { BlocLignes } from '@/shared/components/BlocListe';
import { EmptyState } from '@/shared/components/EmptyState';
import { ListRow } from '@/shared/components/ListRow';
import { PucesDefilantes } from '@/shared/components/PucesDefilantes';
import { listToutesVentes } from '@/features/comptabilite/repository/ventes';
import type { Vente } from '@/features/comptabilite/types';
import { venteADeclarer } from '@/features/comptabilite/utils/ventes';
import { adresseDeLaVente } from '@/features/comptabilite/utils/facturesDeVente';
import type { ProduitVendu } from '@/features/production/simple/VenteProduitSimple';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR, formatMontant } from '@/shared/utils/dates';

const T = TEXTES.production.ventesSimple;

type Onglet = 'facturees' | 'sansFacture';

/**
 * L'historique des ventes d'un produit (fromage, charcuterie, plat, savon ou lait), avant d'en faire une nouvelle : les facturées, et celles vendues sans facture.
 * Chaque ligne ouvre son écriture comptable (la facture de la vente, ou la vente elle-même). `onNouvelle` ouvre la vente.
 */
export function HistoriqueVentesProduit({
  produit,
  onNouvelle,
}: {
  produit: ProduitVendu;
  onNouvelle: () => void;
}) {
  const router = useRouter();
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [onglet, setOnglet] = useState<Onglet>('facturees');

  useFocusEffect(
    useCallback(() => {
      listToutesVentes()
        .then((toutes) => setVentes(toutes.filter((v) => v.categorie === produit.categorie)))
        .catch(() => undefined);
    }, [produit.categorie]),
  );

  const facturees = ventes.filter((v) => venteADeclarer(v));
  const sansFacture = ventes.filter((v) => !venteADeclarer(v));
  const affichees = (onglet === 'facturees' ? facturees : sansFacture).sort((a, b) => b.date.localeCompare(a.date));
  /** Les nombres entre parenthèses : les pièces vendues (et non le nombre de ventes). */
  const pieces = (liste: typeof ventes) => liste.reduce((t, v) => t + (v.quantite ?? 0), 0);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={commonStyles.note}>{T.historique.sousTitre}</Text>
      <PucesDefilantes<Onglet>
        puces={[
          { valeur: 'facturees', label: `${T.historique.facturees} (${pieces(facturees)})` },
          { valeur: 'sansFacture', label: `${T.historique.sansFacture} (${pieces(sansFacture)})` },
        ]}
        valeur={onglet}
        onChoisir={setOnglet}
      />
      {affichees.length === 0 ? (
        <EmptyState title={T.historique.aucune} />
      ) : (
        <BlocLignes>
          {affichees.map((v) => (
            <ListRow
              key={v.id}
              title={v.client?.trim() || v.precision || produit.libelle}
              subtitle={[formatDateFR(v.date), v.precision, v.quantite ? `${v.quantite} ${v.unite}` : '', v.numeroFacture ? `facture ${v.numeroFacture}` : '']
                .filter(Boolean)
                .join(' · ')}
              trailing={<Text style={commonStyles.lineBold}>{formatMontant(v.prix ?? 0)}</Text>}
              onPress={() => router.push(adresseDeLaVente(v.id) as never)}
            />
          ))}
        </BlocLignes>
      )}
      <Button label={T.historique.nouvelle} onPress={onNouvelle} />
    </ScrollView>
  );
}
