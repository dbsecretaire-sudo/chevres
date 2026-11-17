import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { DateField } from '@/shared/components/DateField';
import { FormField } from '@/shared/components/FormField';
import { SelectField } from '@/shared/components/SelectField';
import { listClients } from '@/features/clients/repository';
import { listFournisseurs } from '@/features/fournisseurs/repository';
import { totauxFacture } from '@/features/comptabilite/utils/tva';
import { nomComplet } from '@/shared/utils/personne';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR, formatMontant } from '@/shared/utils/dates';

/** Une ligne de la facture : son produit (ou sa prestation), son détail, son montant TTC et son taux de TVA (sinon celui de la facture). */
export interface LigneModele {
  cle: string;
  titre: string;
  sousTitre?: string;
  montant: number;
  taux?: number;
  /** Un appui sur la ligne (sa fiche, ou son détail à modifier). */
  onOuvrir?: () => void;
  /** La corbeille de la ligne : la retire de la facture. */
  onRetirer?: () => void;
}

/** Ce que la modale d'en-tête enregistre : le tiers, la date et le numéro de la facture. */
export interface ChangementEnTete {
  client: string;
  date: string;
  numero: string;
}

interface Props {
  /** Le titre de la page (« Facture de vente ») ; absent quand l'écran a déjà le sien. */
  titre?: string;
  sousTitre?: string;
  /** Le tiers de la facture : le client (vente) ou le fournisseur (achat). */
  client: string;
  /** Son libellé dans l'en-tête (« Client » par défaut, « Tiers » pour un achat). */
  libelleClient?: string;
  /** La liste des tiers (clients ou fournisseurs) : le tiers se prend dans un menu déroulant. Absente : une saisie libre. */
  chargerTiers?: () => Promise<string[]>;
  date: string;
  numero?: string;
  /** Les autres informations de l'en-tête (le type, la catégorie…), une par ligne. */
  extrasEntete?: string[];
  /** Le taux de TVA de la facture, pour les lignes qui n'en ont pas. */
  tauxParDefaut?: number;
  lignes: LigneModele[];
  /** Le montant d'une facture sans lignes détaillées. */
  montantSansLignes?: number;
  /** Ajoute une ligne : le bouton « + nouvelle ligne », sous les lignes. Sans lui (et sans ligne), la carte des lignes n'apparaît pas. */
  onAjouterLigne?: () => void;
  /** Le tiers ne se change plus (une facture d'achat qui a des lignes) : sa case de la modale est verrouillée. */
  tiersVerrouille?: boolean;
  /** Ce qui se règle dans la modale, sous le numéro (la dépense non facturée, offerte…). */
  contenuModale?: ReactNode;
  /** Enregistre l'en-tête (le tiers, la date, le numéro) depuis la modale du crayon. */
  onChangerEnTete: (changement: ChangementEnTete) => void | Promise<void>;
}

/**
 * Le modèle de toutes les factures de l'application : un en-tête (le tiers, la date, le numéro) qu'un crayon modifie dans une seule modale,
 * les lignes (un appui ouvre la ligne, la corbeille la retire) suivies de « + nouvelle ligne », puis les totaux (HTVA, TVA, TTC).
 */
export function ModeleFacture({
  titre,
  sousTitre,
  client,
  libelleClient,
  chargerTiers,
  date,
  numero,
  extrasEntete = [],
  tauxParDefaut,
  lignes,
  montantSansLignes,
  onAjouterLigne,
  tiersVerrouille = false,
  contenuModale,
  onChangerEnTete,
}: Props) {
  const T = TEXTES.comptabilite.factureDeVente;
  const N = TEXTES.comptabilite.nouvelleEcriture;
  const [enTeteOuverte, setEnTeteOuverte] = useState(false);
  const [brouillonClient, setBrouillonClient] = useState('');
  const [brouillonDate, setBrouillonDate] = useState('');
  const [brouillonNumero, setBrouillonNumero] = useState('');
  const [nomsTiers, setNomsTiers] = useState<string[]>([]);
  useEffect(() => {
    if (enTeteOuverte && chargerTiers) chargerTiers().then(setNomsTiers).catch(() => undefined);
  }, [enTeteOuverte, chargerTiers]);
  /** Les tiers au menu déroulant ; le tiers actuel y figure même s'il n'est pas dans la liste. */
  const optionsTiers = useMemo(() => {
    const noms = [...new Set(nomsTiers)];
    if (brouillonClient && !noms.includes(brouillonClient)) noms.unshift(brouillonClient);
    return noms.map((nom) => ({ value: nom, label: nom }));
  }, [nomsTiers, brouillonClient]);
  const totaux = totauxFacture(lignes.length > 0 ? lignes : [{ montant: montantSansLignes ?? 0 }], tauxParDefaut);
  const libelle = libelleClient ?? T.client;

  const ouvrirEnTete = () => {
    setBrouillonClient(client);
    setBrouillonDate(date);
    setBrouillonNumero(numero ?? '');
    setEnTeteOuverte(true);
  };

  return (
    <>
      {titre ? (
        <View style={commonStyles.gap2}>
          <Text style={commonStyles.title}>{titre}</Text>
          {sousTitre ? <Text style={commonStyles.muted}>{sousTitre}</Text> : null}
        </View>
      ) : null}

      {/* L'en-tête : le tiers, la date et le numéro, modifiables d'un seul crayon ; puis les autres informations. */}
      <Card style={commonStyles.gap6}>
        {/* Le crayon est sur la ligne du client, à droite ; la date et le numéro suivent. */}
        <View style={ligneEntete}>
          <Text style={[commonStyles.valueText, { flex: 1 }]}>{`${libelle} : ${client || '—'}`}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={TEXTES.commun.general.modifier} onPress={ouvrirEnTete} hitSlop={8}>
            <Ionicons name="pencil-outline" size={20} color={colors.primary} />
          </Pressable>
        </View>
        <Text style={commonStyles.valueText}>{`${T.date} : ${formatDateFR(date)}`}</Text>
        <Text style={commonStyles.valueText}>{`${T.numero} ${numero?.trim() || '—'}`}</Text>
        {extrasEntete.map((ligne) => (
          <Text key={ligne} style={commonStyles.line}>
            {ligne}
          </Text>
        ))}
      </Card>

      {/* Les lignes, puis « + nouvelle ligne » : la carte n'existe que s'il y a des lignes ou une ligne à ajouter. */}
      {lignes.length > 0 || onAjouterLigne ? (
      <Card style={commonStyles.gap6}>
        {lignes.map((ligne) => (
          <Pressable key={ligne.cle} accessibilityRole="button" disabled={!ligne.onOuvrir} onPress={ligne.onOuvrir}>
            <View style={commonStyles.rowBetweenTight}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={commonStyles.line}>{ligne.titre}</Text>
                {ligne.sousTitre ? <Text style={commonStyles.muted}>{ligne.sousTitre}</Text> : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={commonStyles.lineBold}>{formatMontant(ligne.montant)}</Text>
                {ligne.onRetirer ? (
                  <Pressable hitSlop={8} onPress={ligne.onRetirer} accessibilityLabel={T.retirer}>
                    <Ionicons name="trash-outline" size={22} color={colors.danger} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          </Pressable>
        ))}
        {onAjouterLigne ? (
          <Pressable accessibilityRole="button" onPress={onAjouterLigne} style={{ paddingVertical: 8 }}>
            <Text style={{ color: colors.primary, fontStyle: 'italic', fontWeight: '600' }}>{T.ajouterLigne}</Text>
          </Pressable>
        ) : null}
      </Card>
      ) : null}

      {/* Les totaux : le HTVA, la TVA, puis le TTC. */}
      <Card style={commonStyles.gap6}>
        <View style={commonStyles.rowBetweenTight}>
          <Text style={commonStyles.muted}>{N.totalHtva}</Text>
          <Text style={commonStyles.muted}>{formatMontant(totaux.htva)}</Text>
        </View>
        <View style={commonStyles.rowBetweenTight}>
          <Text style={commonStyles.muted}>{N.tva}</Text>
          <Text style={commonStyles.muted}>{formatMontant(totaux.tva)}</Text>
        </View>
        <View style={commonStyles.separateur} />
        <View style={commonStyles.rowBetweenTight}>
          <Text style={commonStyles.cardTitle}>{N.totalFacture}</Text>
          <Text style={commonStyles.cardTitle}>{formatMontant(totaux.ttc)}</Text>
        </View>
      </Card>

      {/* La modale de l'en-tête : le tiers, la date et le numéro, enregistrés ensemble. */}
      <Modal visible={enTeteOuverte} animationType="slide" onRequestClose={() => setEnTeteOuverte(false)}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
          <Text style={commonStyles.title}>{T.enTete}</Text>
          {/* Le tiers : pour une vente, un menu déroulant des clients (avec recherche) ; pour un achat, une saisie libre. */}
          {chargerTiers && !tiersVerrouille ? (
            <SelectField
              label={libelle}
              value={brouillonClient}
              options={optionsTiers}
              onChange={setBrouillonClient}
              searchable
              placeholder={`Choisir un ${libelle.toLowerCase()}`}
            />
          ) : (
            <FormField
              label={libelle}
              value={brouillonClient}
              onChangeText={setBrouillonClient}
              editable={!tiersVerrouille}
              aide={tiersVerrouille ? T.tiersVerrouille : undefined}
            />
          )}
          <DateField label={TEXTES.commun.general.date} value={brouillonDate || date} onChange={setBrouillonDate} />
          <FormField label={T.numero} value={brouillonNumero} onChangeText={setBrouillonNumero} />
          {contenuModale}
          <Button
            label={N.ok}
            onPress={() => {
              setEnTeteOuverte(false);
              void onChangerEnTete({
                client: brouillonClient.trim(),
                date: brouillonDate || date,
                numero: brouillonNumero.trim(),
              });
            }}
          />
          <Button label={TEXTES.commun.general.annuler} variant="secondary" onPress={() => setEnTeteOuverte(false)} />
        </ScrollView>
      </Modal>
    </>
  );
}

const ligneEntete = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 };

/** Les noms des clients : le menu déroulant du tiers d'une vente. */
export async function listerNomsClients(): Promise<string[]> {
  return (await listClients()).map((c) => nomComplet(c));
}

/** Les noms des fournisseurs : le menu déroulant du tiers d'une dépense (achat). */
export async function listerNomsFournisseurs(): Promise<string[]> {
  return (await listFournisseurs()).map((f) => f.nomEntreprise || f.nom);
}
