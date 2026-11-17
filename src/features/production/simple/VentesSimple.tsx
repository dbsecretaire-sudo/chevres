import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';
import { useNavigation } from 'expo-router';
import { ListeDeChoix } from '@/features/production/simple/ListeDeChoix';
import { HistoriqueVentesProduit } from '@/features/production/simple/HistoriqueVentesProduit';
import { VenteProduitSimple, type ProduitVendu } from '@/features/production/simple/VenteProduitSimple';
import { ViandeAVendreSimple } from '@/features/production/simple/ViandeAVendreSimple';
import { ViandeSimple } from '@/features/production/simple/ViandeSimple';
import { CATEGORIE_VENTE } from '@/shared/constants/comptabilite';
import { PRODUIT_A_LOTS } from '@/shared/constants/stock';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.production.ventesSimple;

/** Les produits qu'on vend : leur nom, leur dessin, la catégorie de leur vente, ce que compte leur prix, et d'où viennent leurs articles (rien pour le lait). */
const PRODUITS: ProduitVendu[] = [
  { cle: 'fromage', libelle: T.fromage, icone: 'cheese', categorie: CATEGORIE_VENTE.FROMAGE, unite: 'piece', articles: PRODUIT_A_LOTS.FROMAGE },
  { cle: 'charcuterie', libelle: T.charcuterie, icone: 'knife', categorie: CATEGORIE_VENTE.BOUCHERIE_CHARCUTERIE, unite: 'piece', articles: PRODUIT_A_LOTS.CHARCUTERIE },
  { cle: 'plat', libelle: T.plat, icone: 'pot-steam', categorie: CATEGORIE_VENTE.BOUCHERIE_CHARCUTERIE, unite: 'piece', articles: PRODUIT_A_LOTS.PLAT },
  { cle: 'savon', libelle: T.savon, icone: 'hand-wash', categorie: CATEGORIE_VENTE.SAVONS, unite: 'piece', articles: PRODUIT_A_LOTS.SAVON },
  { cle: 'lait', libelle: T.lait, icone: 'water', categorie: CATEGORIE_VENTE.LAIT, unite: 'litre' },
];

/** La viande a ses pages simples, ici même. */
const AUTRES = { viandeAVendre: 'viandeAVendre', viandeAFacturer: 'viandeAFacturer' } as const;

/** Le nom du choix (un produit, ou la viande à vendre ou à facturer), pour le titre de sa page. */
export function libelleDuChoixVentes(cle: string): string {
  const produit = PRODUITS.find((p) => p.cle === cle);
  if (produit) return produit.libelle;
  if (cle === AUTRES.viandeAVendre) return TEXTES.accueil.ferme.terrain.tuiles.viandeAVendre;
  if (cle === AUTRES.viandeAFacturer) return TEXTES.accueil.ferme.terrain.tuiles.viandeAFacturer;
  return '';
}

/** Une étape des ventes : la catégorie choisie (aucune, au choix), et si l'on ouvre une nouvelle vente de cette catégorie. */
export interface EtapeVentes {
  choix: string | null;
  nouvelle: boolean;
}

/** L'étape d'avant : d'une nouvelle vente, l'historique du produit ; d'un produit (ou de la viande), le choix des catégories. */
function etapeAvant(e: EtapeVentes): EtapeVentes {
  return e.nouvelle ? { choix: e.choix, nouvelle: false } : { choix: null, nouvelle: false };
}

/**
 * Les pages des ventes, à l'étape donnée : le choix des catégories, l'historique d'un produit, une nouvelle vente, ou la viande. L'étape vient de l'appelant
 * (la page ventes-simple la lit dans son adresse, pour que la flèche « précédent » de l'en-tête revienne à l'étape d'avant). `onChoisir` ouvre une catégorie,
 * `onNouvelle` ouvre une nouvelle vente, `onRetour` revient d'une étape.
 */
export function VentesSimpleEtape({
  choix,
  nouvelle,
  onChoisir,
  onNouvelle,
  onRetour,
}: {
  choix: string | null;
  nouvelle: boolean;
  onChoisir: (cle: string) => void;
  onNouvelle: () => void;
  onRetour: () => void;
}) {
  const produit = PRODUITS.find((p) => p.cle === choix);

  if (choix === AUTRES.viandeAVendre) return <ViandeAVendreSimple onRetour={onRetour} />;
  if (choix === AUTRES.viandeAFacturer) return <ViandeSimple onRetour={onRetour} />;
  if (produit && nouvelle) return <VenteProduitSimple produit={produit} onRetour={onRetour} />;
  if (produit) return <HistoriqueVentesProduit produit={produit} onNouvelle={onNouvelle} />;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <ListeDeChoix
        presentation="tuiles"
        choix={[
          ...PRODUITS.map(({ cle, libelle, icone }) => ({ cle, libelle, icone })),
          { cle: AUTRES.viandeAVendre, libelle: TEXTES.accueil.ferme.terrain.tuiles.viandeAVendre, icone: 'food-steak' as const },
          { cle: AUTRES.viandeAFacturer, libelle: TEXTES.accueil.ferme.terrain.tuiles.viandeAFacturer, icone: 'food-steak' as const },
        ]}
        onChoisir={(c) => onChoisir(c.cle)}
      />
    </ScrollView>
  );
}

/**
 * Les ventes gardées dans la page de l'atelier : l'étape est dans l'état de la page, et « précédent » (la flèche de l'en-tête) revient à l'étape d'avant.
 */
export function VentesSimple() {
  const [etape, setEtape] = useState<EtapeVentes>({ choix: null, nouvelle: false });
  const navigation = useNavigation();

  // La flèche « précédent » de l'en-tête, d'une catégorie ouverte, revient à l'étape d'avant (et non à la page d'avant).
  useEffect(() => {
    if (!etape.choix) return undefined;
    return navigation.addListener('beforeRemove', (e) => {
      e.preventDefault();
      setEtape(etapeAvant);
    });
  }, [etape.choix, navigation]);

  return (
    <VentesSimpleEtape
      choix={etape.choix}
      nouvelle={etape.nouvelle}
      onChoisir={(cle) => setEtape({ choix: cle, nouvelle: false })}
      onNouvelle={() => setEtape({ choix: etape.choix, nouvelle: true })}
      onRetour={() => setEtape(etapeAvant)}
    />
  );
}
