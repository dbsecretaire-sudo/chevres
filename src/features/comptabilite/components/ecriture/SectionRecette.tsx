import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/shared/components/Button';
import { bonDeCommandeAuClient } from '@/features/clients/services/categorie';
import { styles } from '@/shared/styles/comptabilite/SectionRecette.styles';
import { useRouter } from 'expo-router';
import { useAdresseCourante } from '@/shared/hooks/useAdresseCourante';
import { ACTIVITE_COMMUNE } from '@/shared/constants/etablissements';
import { FormField } from '@/shared/components/FormField';
import { SelectFieldEditable } from '@/shared/components/SelectFieldEditable';
import {
  ChampCategorieCompte,
  ChampMontantTtc,
  NoteComptePcg,
} from '@/features/comptabilite/components/ecriture/ChampsEcriture';
import {
  ChampTypeAide,
  ChampsAide,
  ChampsVenteAnimal,
  ChampsVenteOeufs,
  ChampsVenteCabris,
  ChampsVenteFromage,
  ChampsVenteLait,
  ChampsVenteViande,
} from '@/features/comptabilite/components/ecriture/ChampsVente';
import type { EtatNouvelleEcriture } from '@/features/comptabilite/hooks/useNouvelleEcriture';
import type { Vente } from '@/features/comptabilite/types';
import { libelleCategorieVente } from '@/features/comptabilite/utils/ventes';
import { CATEGORIE_RECETTE } from '@/shared/constants/comptabilite';
import { AncreVisite } from '@/shared/components/AncreVisite';
import { ChampVehicule } from '@/features/comptabilite/components/ChampVehicule';
import { ChampVoletCooperative } from '@/features/comptabilite/components/ChampVoletCooperative';
import { ChampNumeroFacture } from '@/features/comptabilite/components/ChampNumeroFacture';
import { ROUTES } from '@/shared/constants/routes';
import { SECTION_STOCK, SECTION_STOCK_PAR_CATEGORIE_RECETTE } from '@/shared/constants/stock';
import { categorieClientDe, pasEncaisseeAffichee } from '@/shared/dictionnaire/categoriesClient';
import { TEXTES } from '@/shared/textes';
import { SelectField } from '@/shared/components/SelectField';
import { Checkbox } from '@/shared/components/Checkbox';
import { commonStyles } from '@/shared/styles/commonStyles';
import { SectionForm } from '@/shared/components/SectionForm';
import { ChampPaiement } from '@/features/comptabilite/components/ChampPaiement';
import { ChampTauxTva } from '@/features/comptabilite/components/ecriture/ChampTauxTva';
import { parseDecimal } from '@/shared/utils/nombres';
import { ChampCircuit } from '@/features/commercial/components/ChampCircuit';
import { ajouterMois } from '@/features/comptabilite/services/tresorerie';
import { todayISO } from '@/shared/utils/dates';
import { optionClient } from '@/features/contacts/services/optionsContacts';

/**
 * Première étape d'un crédit : la date, le contact, et pour une vente de production son numéro de facture (avec ou sans facture) et son
 * circuit. `onCommande` ouvre le choix d'une commande à transformer en vente.
 */
export function SectionRecetteContact({
  e,
  date,
  onCommande,
}: {
  e: EtatNouvelleEcriture;
  date: ReactNode;
  onCommande?: () => void;
}) {
  const router = useRouter();
  const retour = useAdresseCourante();
  const optionsClients = e.clients.map(optionClient);
  /** Le choix avec ou sans facture : il vaut pour toute recette, pas seulement pour les ventes de production. */
  const boutonFacture = (
    <View style={styles.basculeFacture}>
      <Button
        variant={e.avecFacture ? 'primary' : 'secondary'}
        label={e.avecFacture ? TEXTES.comptabilite.nouvelleEcriture.avecFacture : TEXTES.comptabilite.nouvelleEcriture.sansFacture}
        onPress={() => {
          e.basculerAvecFacture();
          // Avec facture, les animaux ont une boucle ; sans, ils n'en ont pas : ceux déjà choisis ne conviennent plus (sauf ceux d'un départ verrouillé).
          if (!e.departVerrouille) e.setAnimaux([]);
        }}
      />
    </View>
  );

  return (
    <>
      {/* L'identification : la date, le client, et pour une vente de production s'il souhaite la déclarer (numéro de facture). */}
      <SectionForm>
        {date}
        {/* Une commande à transformer en vente : le contact, le circuit et le produit sont repris. */}
        {e.estProductionVente && onCommande && bonDeCommandeAuClient(e.clientSelectionne) ? (
          <Button
            variant="secondary"
            label={TEXTES.comptabilite.nouvelleEcriture.venteSurCommande}
            onPress={onCommande}
          />
        ) : null}
        {/* D'abord à qui : le client, et pour une vente de production s'il souhaite la déclarer (numéro de facture). */}
        <SelectFieldEditable
          label={
            e.estProductionVente
              ? TEXTES.commun.general.client
              : TEXTES.comptabilite.nouvelleEcriture.clientOrganisme
          }
          required
          searchable
          placeholder={TEXTES.commun.general.choixDuClient}
          value={e.clientId}
          onChange={e.choisirClient}
          verrouille={e.commandeVerrouillee}
          options={optionsClients}
          parCategories
          onEdit={() => router.push(ROUTES.clientsDepuis(retour))}
        />
        {e.estProductionVente ? (
          <View style={commonStyles.row}>
            {/* Avec facture : son numéro ; le bouton à côté passe de « Avec facture » à « Sans facture » (et inversement). */}
            {e.avecFacture ? (
              <View style={commonStyles.flex1}>
                <ChampNumeroFacture
                  value={e.numeroFacture}
                  onChange={e.setNumeroFacture}
                  libre={e.numeroFactureLibre}
                  reajustementPossible={e.reajustementPossible}
                  reajustement={e.reajustement}
                  onReajustement={e.setReajustement}
                  facultatif={e.departVerrouille}
                />
              </View>
            ) : (
              <View style={commonStyles.flex1} />
            )}
            <View style={styles.basculeFacture}>
              <Button
                variant={e.avecFacture ? 'primary' : 'secondary'}
                label={
                  e.avecFacture
                    ? TEXTES.comptabilite.nouvelleEcriture.avecFacture
                    : TEXTES.comptabilite.nouvelleEcriture.sansFacture
                }
                // Un départ verrouillé : ses animaux ont des boucles, la vente reste déclarée.
                disabled={e.departVerrouille}
                onPress={() => {
                  e.basculerAvecFacture();
                  // Avec facture, les animaux ont une boucle ; sans, ils n'en ont pas : ceux déjà choisis ne conviennent plus (sauf ceux d'un départ verrouillé).
                  if (!e.departVerrouille) e.setAnimaux([]);
                }}
              />
            </View>
          </View>
        ) : e.categorieRecette !== CATEGORIE_RECETTE.AIDE ? (
          <View style={commonStyles.row}>
            <View style={commonStyles.flex1}>
              <FormField
                label={TEXTES.comptabilite.nouvelleEcriture.nDeFactureOuObjet}
                value={e.description}
                onChangeText={e.setDescription}
                placeholder={TEXTES.comptabilite.nouvelleEcriture.precisions}
              />
            </View>
            {boutonFacture}
          </View>
        ) : null}
        {/* Le circuit par lequel la vente passe (facultatif) : le volet Commercial en fait le bilan. */}
        {e.estProductionVente ? (
          <View
            pointerEvents={e.commandeVerrouillee ? 'none' : 'auto'}
            style={e.commandeVerrouillee ? commonStyles.verrouille : undefined}
          >
            <ChampCircuit value={e.circuit} onChange={e.setCircuit} required />
          </View>
        ) : null}
      </SectionForm>

    </>
  );
}

/** Seconde étape d'un crédit : la catégorie, ce qui est vendu, son montant, puis le paiement. */
export function SectionRecetteVente({ e }: { e: EtatNouvelleEcriture }) {
  const router = useRouter();
  const retour = useAdresseCourante();

  return (
    <>
      {/* Les informations : la catégorie, ce qui est vendu et son montant. */}
      <SectionForm>
        {/* Un départ d'animaux vivants : sa catégorie est celle du départ, elle ne se change pas (ni son détail). */}
        {e.departVerrouille ? (
          <FormField
            label={TEXTES.comptabilite.nouvelleEcriture.categorieDeRecette}
            value={libelleCategorieVente({ categorie: e.categorieRecette as Vente['categorie'], activite: e.activite })}
            editable={false}
            style={commonStyles.verrouille}
            aide={TEXTES.comptabilite.nouvelleEcriture.departVerrouille}
          />
        ) : null}
        {e.departVerrouille ? null : (
        <AncreVisite id="ecriture.categorie">
        <ChampCategorieCompte
          label={TEXTES.comptabilite.nouvelleEcriture.categorieDeRecette}
          // Le libellé est un lien : l'inventaire, à la section de la catégorie choisie (c'est lui qui tient ses prix et ses lignes).
          onPressLabel={
            e.activite !== ACTIVITE_COMMUNE
              ? () =>
                  router.push(
                    ROUTES.stockDepuis(
                      retour,
                      SECTION_STOCK_PAR_CATEGORIE_RECETTE[e.categorieRecette],
                      e.activite,
                    ),
                  )
              : undefined
          }
          // Une vente d'œufs est liée à la liste des œufs de l'inventaire : le crayon y mène (le prix s'y change).
          onEdit={
            e.categorieRecette === CATEGORIE_RECETTE.OEUFS
              ? () =>
                  router.push(
                    ROUTES.stockDepuis(
                      retour,
                      SECTION_STOCK.OEUFS,
                      e.activite === ACTIVITE_COMMUNE ? undefined : e.activite,
                    ),
                  )
              : undefined
          }
          value={e.groupeRecetteAffiche}
          onChange={e.choisirGroupeRecette}
          options={e.optionsGroupesRecette}
          demanderCompte={e.categorieRecette === CATEGORIE_RECETTE.AUTRE && !e.categorieAjoutee}
          compte={e.compteRecetteAutre}
          onCompteChange={e.setCompteRecetteAutre}
          optionsCompte={e.optionsCompteRecette}
          onGererComptes={() => router.push(ROUTES.COMPTES_PCG)}
        />
        </AncreVisite>
        )}

        {/* Seconde liste : lait ou fromage ; boucherie, petits, animal sur pied ou vivant. */}
        {e.categoriesDuGroupe.length > 1 && !e.departVerrouille && !e.commandeVerrouillee && (
          <SelectField
            label={TEXTES.comptabilite.nouvelleEcriture.detailDeLaVente}
            required
            value={e.categorieRecette}
            onChange={e.changerCategorieRecette}
            options={e.categoriesDuGroupe.map((categorie) => ({
              value: categorie,
              label: libelleCategorieVente({
                categorie: categorie as Vente['categorie'],
                activite: e.activite,
              }),
            }))}
          />
        )}

        <NoteComptePcg compte={e.compteAffiche} />

        {/* Une aide se décrit par son type (DPB, ICHN…). */}
        {e.categorieRecette === CATEGORIE_RECETTE.AIDE && <ChampTypeAide e={e} />}
        {/* Une association ou une coopérative agricole : son volet (vente groupée…). */}
        {e.voletAffiche ? (
          <ChampVoletCooperative value={e.voletCooperative} volets={e.voletsProposes} onChange={e.setVoletCooperative} />
        ) : null}
        {/* Ce que l'assurance d'un véhicule verse : le véhicule de la flotte, par sa plaque. */}
        {e.categorieRecette === CATEGORIE_RECETTE.ASSURANCE_VEHICULE ? (
          <>
            <ChampVehicule value={e.vehiculeId} onChange={e.setVehiculeId} />
            <FormField
              label={TEXTES.flotte.motif.indemnite}
              required
              value={e.motif}
              onChangeText={e.setMotif}
              placeholder={TEXTES.flotte.motif.exempleIndemnite}
              aide={TEXTES.flotte.motif.aide}
            />
          </>
        ) : null}

        {(e.categorieRecette === CATEGORIE_RECETTE.AUTRE || e.categorieRecette === CATEGORIE_RECETTE.PRESTATIONS) && (
          <>
            {/* Le libellé de la prestation : il s'affiche sur sa ligne dans la facture. */}
            <FormField
              label={TEXTES.comptabilite.nouvelleEcriture.libellePrestation}
              required
              value={e.description}
              onChangeText={e.setDescription}
              placeholder={TEXTES.comptabilite.nouvelleEcriture.libellePrestationAide}
            />
            <ChampMontantTtc value={e.montant} onChange={e.setMontant} />
            {/* Le taux de TVA de la prestation : il s'applique à toute la facture (les montants s'affichent HT et TVA). */}
            <ChampTauxTva value={e.tauxTvaVente} onChange={e.setTauxTvaVente} ttc={parseDecimal(e.montant)} />
          </>
        )}

        {e.categorieRecette === CATEGORIE_RECETTE.AIDE && <ChampsAide e={e} />}

        {e.categorieRecette === CATEGORIE_RECETTE.LAIT && <ChampsVenteLait e={e} />}
        {e.categorieRecette === CATEGORIE_RECETTE.FROMAGE && <ChampsVenteFromage e={e} />}
        {e.categorieRecette === CATEGORIE_RECETTE.CABRIS && <ChampsVenteCabris e={e} />}
        {(e.categorieRecette === CATEGORIE_RECETTE.ANIMAL_SUR_PIED ||
          e.categorieRecette === CATEGORIE_RECETTE.ANIMAL_VIVANT ||
          e.categorieRecette === CATEGORIE_RECETTE.ANIMAL_MORT) && <ChampsVenteAnimal e={e} />}
        {e.categorieRecette === CATEGORIE_RECETTE.OEUFS && <ChampsVenteOeufs e={e} />}
        {(e.categorieRecette === CATEGORIE_RECETTE.VIANDE ||
          e.categorieRecette === CATEGORIE_RECETTE.BOUCHERIE_CHARCUTERIE ||
          e.categorieRecette === CATEGORIE_RECETTE.SAVONS) && <ChampsVenteViande e={e} />}

        {/* Le paiement : offert au client, ou encaissé à sa date (d'office), ou pas encore. */}
        <Text style={commonStyles.lineBold}>Règlement</Text>
        {e.estProductionVente ? (
          <>
            <Checkbox
              label={TEXTES.comptabilite.nouvelleEcriture.offert}
              value={e.offert}
              onChange={e.setOffert}
            />
            {e.offert ? (
              <Text style={commonStyles.note}>{TEXTES.comptabilite.nouvelleEcriture.offertAide}</Text>
            ) : null}
          </>
        ) : null}
        {/* En liste de produits, le choix « Encaissé / À encaisser » se fait une fois, sous la liste (il vaut pour toute la facture). */}
        {!e.listeProduits &&
        pasEncaisseeAffichee(e.clientSelectionne ? categorieClientDe(e.clientSelectionne.categorie) : undefined) ? (
          <ChampPaiement
            libellePayee="Encaissé"
            libelleAttente="À encaisser"
            enAttente={e.enAttente}
            onEnAttente={(attente) => {
              e.setEnAttente(attente);
              if (attente && !e.echeance) e.setEcheance(ajouterMois(todayISO(), 1));
            }}
            echeance={e.echeance}
            onEcheance={e.setEcheance}
          />
        ) : null}
      </SectionForm>
    </>
  );
}
