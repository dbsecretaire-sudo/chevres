import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/shared/components/Screen';
import { EmptyState } from '@/shared/components/EmptyState';
import { listToutesVentes, saveVente } from '@/features/comptabilite/repository/ventes';
import { supprimerLaVenteEtRemettreLesAnimaux } from '@/features/comptabilite/services/suppressionVente';
import type { Vente } from '@/features/comptabilite/types';
import { libelleCategorieVente } from '@/features/comptabilite/utils/ventes';
import { cleFactureDeVente } from '@/features/comptabilite/utils/facturesDeVente';
import { ModeleFacture, listerNomsClients, type ChangementEnTete } from '@/features/comptabilite/components/ModeleFacture';
import { LigneVenteBulle } from '@/features/comptabilite/components/LigneVenteBulle';
import { listClients } from '@/features/clients/repository';
import { nomComplet } from '@/shared/utils/personne';
import { ROUTES } from '@/shared/constants/routes';
import { TEXTES } from '@/shared/textes';
import { formatDateFR } from '@/shared/utils/dates';

const T = TEXTES.comptabilite.factureDeVente;

/** Les identifiants (lots, animaux) d'une vente, séparés par « ; ». */
const idsDe = (texte?: string): string[] => (texte ?? '').split(';').filter(Boolean);

/**
 * Une facture de vente à plusieurs produits (ses ventes partagent un numéro de facture ou son document), sur une seule page, dans le modèle commun
 * des factures : l'en-tête (client, date, numéro), un produit par ligne (un appui ouvre sa fiche de vente ; la corbeille le retire de la facture),
 * « + nouvelle ligne », puis les totaux. Un changement d'en-tête vaut pour tous les produits de la facture.
 */
export default function FactureVente() {
  const router = useRouter();
  const { numero = '' } = useLocalSearchParams<{ numero?: string }>();
  const [ventes, setVentes] = useState<Vente[]>([]);
  /** Le produit vendu dont la fenêtre est ouverte (son détail, sans quitter la facture). */
  const [venteOuverte, setVenteOuverte] = useState<string | null>(null);

  const charger = useCallback(() => {
    listToutesVentes()
      .then((toutes) => setVentes(toutes.filter((v) => cleFactureDeVente(v) === numero)))
      .catch(() => undefined);
  }, [numero]);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );

  /** Retire un produit de la facture : sa vente est supprimée (ses lots et ses animaux reviennent au stock). */
  const retirer = (v: Vente) => {
    Alert.alert(T.retirerQuestion, T.retirerMessage, [
      { text: TEXTES.commun.general.annuler, style: 'cancel' },
      {
        text: T.retirer,
        style: 'destructive',
        onPress: async () => {
          // Comme la suppression d'une vente : ses animaux reviennent dans le cheptel, ses lots et son stock aussi.
          await supprimerLaVenteEtRemettreLesAnimaux(v);
          charger();
        },
      },
    ]);
  };

  /**
   * Enregistre l'en-tête sur chaque produit de la facture. Un numéro vide garde le numéro actuel. La facture se retrouve par son regroupement
   * (sinon par son numéro) : si cette clé change, la page s'ouvre sur la nouvelle.
   */
  const changerEnTete = async (changement: ChangementEnTete) => {
    const numeroNouveau = changement.numero || ventes[0]?.numeroFacture || '';
    const sauvees = ventes.map((v) => ({
      ...v,
      client: changement.client || undefined,
      date: changement.date || v.date,
      numeroFacture: numeroNouveau || undefined,
    }));
    await Promise.all(sauvees.map((v) => saveVente(v)));
    const cle = sauvees[0] ? cleFactureDeVente(sauvees[0]) : undefined;
    if (cle && cle !== numero) router.replace(ROUTES.factureDeVente(cle) as never);
    else charger();
  };

  const premiere = ventes[0];
  if (!premiere) {
    return (
      <Screen>
        <EmptyState title={T.introuvable} />
      </Screen>
    );
  }
  const numeroFacture = premiere.numeroFacture?.trim() ?? '';

  return (
    <Screen>
      <ModeleFacture
        titre={numeroFacture ? `${T.numero} ${numeroFacture}` : T.sansNumero}
        sousTitre={`${formatDateFR(premiere.date)} · ${T.produits(ventes.length)}`}
        client={premiere.client?.trim() ?? ''}
        chargerTiers={listerNomsClients}
        date={premiere.date}
        numero={numeroFacture}
        lignes={ventes.map((v) => {
          const lots = idsDe(v.fromages).length;
          const animaux = idsDe(v.animaux).length;
          return {
            cle: v.id,
            titre: `${libelleCategorieVente(v)}${v.quantite ? ` — ${v.quantite} ${v.unite}` : ''}`,
            sousTitre: [v.precision, lots ? T.lots(lots) : '', animaux ? T.animaux(animaux) : ''].filter(Boolean).join(' · ') || undefined,
            montant: v.prix ?? 0,
            taux: v.tauxTva,
            onOuvrir: () => setVenteOuverte(v.id),
            onRetirer: () => retirer(v),
          };
        })}
        onAjouterLigne={async () => {
          // Un produit vendu qui rejoint la facture : la saisie s'ouvre sur ce qui est vendu, pour son client, avec le numéro (ou le document) de la facture.
          const nomClient = premiere.client?.trim();
          const clientId = nomClient
            ? (await listClients().catch(() => [])).find((c) => nomComplet(c) === nomClient)?.id
            : undefined;
          const suite = [
            'type=emise',
            'etape=vente',
            clientId ? `client=${encodeURIComponent(clientId)}` : '',
            numeroFacture ? `numero=${encodeURIComponent(numeroFacture)}` : '',
            premiere.groupe ? `groupe=${encodeURIComponent(premiere.groupe)}` : '',
          ]
            .filter(Boolean)
            .join('&');
          router.push(`${ROUTES.COMPTABILITE_NOUVELLE}?${suite}` as never);
        }}
        onChangerEnTete={changerEnTete}
      />
      {venteOuverte ? (
        <LigneVenteBulle venteId={venteOuverte} onFermer={() => setVenteOuverte(null)} onEnregistre={charger} />
      ) : null}
    </Screen>
  );
}
