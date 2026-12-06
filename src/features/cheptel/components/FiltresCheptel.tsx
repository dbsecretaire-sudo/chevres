import { fondDeFenetre } from '@/shared/styles/fondDeFenetre';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { ChampRecherche } from '@/shared/components/ChampRecherche';
import { Checkbox } from '@/shared/components/Checkbox';
import { DateField } from '@/shared/components/DateField';
import { OngletsSaisie, type OngletSaisie } from '@/shared/components/OngletsSaisie';
import { SelectField } from '@/shared/components/SelectField';
import { Button } from '@/shared/components/Button';
import type { EtatListeCheptel } from '@/features/cheptel/hooks/useListeCheptel';
import { CAUSES_DE_LA_MORT, OPTIONS_STATUT, type FiltreLot } from '@/features/cheptel/utils/filtresCheptel';
import { FILTRE_STATUT_CHEPTEL, TRI_CHEPTEL } from '@/shared/constants/cheptel';
import { CATEGORIE_LOT } from '@/shared/constants/lots';
import { styles } from '@/shared/styles/cheptel/ListeCheptel.styles';
import { commonStyles } from '@/shared/styles/commonStyles';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.cheptel.listeCheptel;

/** Les trois onglets de la fenêtre des filtres. */
type Onglet = 'naissance' | 'statut' | 'filtres';

/** Les cases de l'onglet Filtres : une seule à la fois (présence, renouvellement, semestre, reproduction, avortement). */
type Choix = 'presence' | 'renouvellement' | 'semestre' | 'lot';

const ONGLETS: OngletSaisie<Onglet>[] = [
  { value: 'naissance', label: TEXTES.commun.general.dateDeNaissance },
  { value: 'statut', label: TEXTES.commun.general.statut },
  { value: 'filtres', label: T.ongletFiltres },
];

/** Les options d'un menu d'années : les années disponibles, et « Toutes les années » (valeur vide) si demandé. */
const optionsAnnees = (annees: number[], toutes: boolean) => [
  ...(toutes ? [{ value: '', label: T.toutesLesAnnees }] : []),
  ...annees.map((a) => ({ value: String(a), label: String(a) })),
];

/** Les options du menu de semestre : le 1er (janvier à juin) ou le 2e (juillet à décembre). */
const OPTIONS_SEMESTRE = [
  { value: '1', label: T.premierSemestre },
  { value: '2', label: T.deuxiemeSemestre },
];

/** Deux champs côte à côte sur une même ligne de filtres. */
function LigneFiltres({ gauche, droite }: { gauche: React.ReactNode; droite?: React.ReactNode }) {
  return (
    <View style={styles.filtres}>
      <View style={commonStyles.flex1}>{gauche}</View>
      <View style={commonStyles.flex1}>{droite}</View>
    </View>
  );
}

/**
 * La barre de la liste du cheptel : le champ de recherche et « Filtrer » sur une ligne, comme en comptabilité. Les filtres
 * (date de naissance, statut, présence, renouvellement, semestre, reproduction, avortement) sont dans la fenêtre qu'ouvre « Filtrer ».
 */
export function FiltresCheptel({ e, sansResultat = false }: { e: EtatListeCheptel; sansResultat?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <View style={styles.rechercheLigne}>
        <View style={commonStyles.flex1}>
          <ChampRecherche
            value={e.recherche}
            onChangeText={e.setRecherche}
            placeholder={T.dansTousLesChampsPoints}
          />
        </View>
        <Pressable style={commonStyles.chip} onPress={() => setOuvert(true)}>
          <Text style={commonStyles.labelMuted}>
            {e.filtresActifs
              ? TEXTES.comptabilite.listeTransactions.filtresActifs
              : TEXTES.commun.general.filtrer}
          </Text>
        </Pressable>
      </View>
      {/* Sans résultat ni filtre actif, la rangée n'existe pas : elle ne prend ni place ni espace. */}
      {sansResultat && !e.filtresActifs ? null : (
      <View style={styles.resultatRow}>
        {sansResultat ? null : (
          <Text style={commonStyles.mutedBold}>
            {T.resultatDeuxPoints}
            {e.filtrees.length}
          </Text>
        )}
        {e.filtresActifs ? (
          <Pressable onPress={e.reinitialiserFiltres}>
            <Text style={styles.effacerTexte}>{TEXTES.comptabilite.listeTransactions.effacer}</Text>
          </Pressable>
        ) : null}
      </View>
      )}
      <FenetreFiltres e={e} visible={ouvert} onClose={() => setOuvert(false)} />
    </>
  );
}

/** La fenêtre des filtres, en trois onglets : date de naissance, statut (et causes de la mort), filtres (présence, renouvellement, semestre, lots). */
function FenetreFiltres({
  e,
  visible,
  onClose,
}: {
  e: EtatListeCheptel;
  visible: boolean;
  onClose: () => void;
}) {
  const [onglet, setOnglet] = useState<Onglet>('statut');
  const { choisirStatut, majPrecis, setTri, setLotFiltre } = e;
  /** Passer d'un onglet à l'autre remet à zéro les critères des autres onglets : seul l'onglet ouvert garde ses choix. */
  const changerOnglet = (nouveau: Onglet) => {
    if (nouveau !== 'naissance') majPrecis({ dateNaissanceDebut: '', dateNaissanceFin: '' });
    if (nouveau !== 'statut') choisirStatut(FILTRE_STATUT_CHEPTEL.VIVANTE);
    if (nouveau !== 'filtres') {
      setTri(TRI_CHEPTEL.BOUCLE);
      setLotFiltre(null);
      majPrecis({ anneePresence: '', anneeRenouv: '', semestreMiseBas: '', anneeMiseBas: '' });
    }
    setOnglet(nouveau);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={fondDeFenetre()} onPress={onClose}>
        <Pressable style={styles.feuille}>
          <Text style={styles.titreFeuille}>{TEXTES.commun.general.filtrer}</Text>
          <OngletsSaisie onglets={ONGLETS} valeur={onglet} onChange={changerOnglet} />
          <ScrollView contentContainerStyle={styles.feuilleContenu} keyboardShouldPersistTaps="handled">
            {onglet === 'naissance' && <OngletNaissance e={e} />}
            {onglet === 'statut' && <OngletStatut e={e} />}
            {onglet === 'filtres' && <OngletFiltres e={e} />}
          </ScrollView>
          <View style={commonStyles.row}>
            <Button
              style={commonStyles.flex1}
              variant="secondary"
              label={TEXTES.comptabilite.filtreTransactionsModal.reinitialiser}
              onPress={e.reinitialiserFiltres}
            />
            <Button
              style={commonStyles.flex1}
              label={TEXTES.comptabilite.filtreTransactionsModal.appliquer}
              onPress={onClose}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Onglet « Date de naissance » : une plage Du / Au, appliquée quel que soit le tri. */
function OngletNaissance({ e }: { e: EtatListeCheptel }) {
  const { precis, majPrecis } = e;
  const renseignee = precis.dateNaissanceDebut || precis.dateNaissanceFin;
  return (
    <>
      <LigneFiltres
        gauche={
          <DateField
            label={T.du}
            value={precis.dateNaissanceDebut}
            onChange={(v) => majPrecis({ dateNaissanceDebut: v })}
          />
        }
        droite={
          <DateField
            label={T.au}
            value={precis.dateNaissanceFin}
            onChange={(v) => majPrecis({ dateNaissanceFin: v })}
          />
        }
      />
      {renseignee ? (
        <Pressable onPress={() => majPrecis({ dateNaissanceDebut: '', dateNaissanceFin: '' })}>
          <Text style={styles.effacerTexte}>{T.effacerLaDateDeNaissance}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

/**
 * Onglet « Statut » : Vivant, Mort ou Tout (un seul choix). Les causes de la mort (plusieurs choix) ne sont actives que
 * pour Mort ou Tout : pour Vivant, elles sont grisées.
 */
function OngletStatut({ e }: { e: EtatListeCheptel }) {
  const { statutFiltre, choisirStatut, causes, basculerCause, precis, majPrecis, anneesFiltres, nombreParCause } = e;
  const vivant = statutFiltre === FILTRE_STATUT_CHEPTEL.VIVANTE;
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {OPTIONS_STATUT.map((option) => (
          <Checkbox
            key={option.value}
            label={option.label}
            value={statutFiltre === option.value}
            // Un seul choix : cocher une option décoche l'autre, et ne se décoche pas toute seule.
            onChange={(cochee) => {
              if (cochee) choisirStatut(option.value);
            }}
          />
        ))}
      </View>
      <Text style={commonStyles.lineSemiBold}>{T.causeDeLaMort}</Text>
      <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, gap: 6 }}>
        {CAUSES_DE_LA_MORT.map((cause) => (
          <Checkbox
            key={cause.value}
            label={`${cause.label} (${nombreParCause[cause.value]})`}
            value={causes.includes(cause.value)}
            disabled={vivant}
            onChange={(cochee) => basculerCause(cause.value, cochee)}
          />
        ))}
      </View>
      <Text style={commonStyles.lineSemiBold}>{T.dateDeLaMort}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {/* Un seul choix : toutes les dates, une année, ou une date précise (vide = toutes). */}
        <Checkbox
          label={T.dateMortTout}
          value={precis.modeSortie === ''}
          disabled={vivant}
          onChange={(cochee) => {
            if (cochee) majPrecis({ modeSortie: '', anneeSortie: '', dateSortie: '' });
          }}
        />
        <Checkbox
          label={T.dateMortAnnee}
          value={precis.modeSortie === 'annee'}
          disabled={vivant}
          onChange={(cochee) => {
            if (cochee) majPrecis({ modeSortie: 'annee', dateSortie: '' });
          }}
        />
        <Checkbox
          label={T.dateMortPrecise}
          value={precis.modeSortie === 'date'}
          disabled={vivant}
          onChange={(cochee) => {
            if (cochee) majPrecis({ modeSortie: 'date', anneeSortie: '' });
          }}
        />
      </View>
      {precis.modeSortie === 'annee' && (
        <SelectField
          label={T.annee}
          value={precis.anneeSortie}
          onChange={(v) => majPrecis({ anneeSortie: v })}
          options={optionsAnnees(anneesFiltres.mort, false)}
        />
      )}
      {precis.modeSortie === 'date' && (
        <DateField
          label={T.dateExacteDeLaMort}
          value={precis.dateSortie}
          onChange={(v) => majPrecis({ dateSortie: v })}
        />
      )}
    </>
  );
}

/**
 * Une case de lot (reproduction, avortement) : « Tout », ou une année, un seul des deux. Cochée, elle est la seule case de l'onglet Filtres active.
 */
function CaseLot({
  label,
  categorie,
  filtre,
  annees,
  choisir,
}: {
  label: string;
  categorie: FiltreLot['categorie'];
  filtre: FiltreLot | null;
  /** Les années où un lot de cette catégorie existe (le menu d'année les propose). */
  annees: number[];
  choisir: (filtre: FiltreLot | null) => void;
}) {
  const cochee = filtre?.categorie === categorie;
  // Le choix « Année » reste local : il s'ouvre sans année, et « Tout » ne retient que la catégorie.
  const [enAnnee, setEnAnnee] = useState(cochee && !!filtre?.annee);
  return (
    <>
      <Checkbox
        label={label}
        value={cochee}
        onChange={(c) => {
          setEnAnnee(false);
          choisir(c ? { categorie, annee: '' } : null);
        }}
      />
      {cochee && (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingLeft: 16 }}>
            <Checkbox
              label={T.renouvellementTout}
              value={!enAnnee}
              onChange={(c) => {
                if (!c) return;
                setEnAnnee(false);
                choisir({ categorie, annee: '' });
              }}
            />
            <Checkbox
              label={T.renouvellementAnnee}
              value={enAnnee}
              onChange={(c) => {
                if (c) setEnAnnee(true);
              }}
            />
          </View>
          {enAnnee && (
            <SelectField
              label={T.annee}
              value={filtre?.annee ?? ''}
              onChange={(v) => choisir({ categorie, annee: v })}
              options={optionsAnnees(annees, false)}
            />
          )}
        </>
      )}
    </>
  );
}

/**
 * Onglet « Filtres » : présence sur l'exploitation, renouvellement, semestre de mise bas, reproduction et avortement.
 * Une seule de ces cases est active à la fois : cocher l'une vide les autres.
 */
function OngletFiltres({ e }: { e: EtatListeCheptel }) {
  const { precis, majPrecis, triActif, setTri, lotFiltre, setLotFiltre, anneesFiltres, nombreParFiltreLot } = e;
  // Renouvellement : « Tout », ou une année précise. Gardé ici pour afficher le choix.
  const [renouvellementAnnee, setRenouvellementAnnee] = useState(precis.anneeRenouv !== '');
  // Le semestre de mise bas : une case comme les autres.
  const [semestreCoche, setSemestreCoche] = useState(precis.semestreMiseBas !== '' || precis.anneeMiseBas !== '');

  /** Une seule case à la fois : celle qu'on garde, les autres sont vidées (leur choix et leurs champs). */
  const libererSauf = (garde: Choix) => {
    if (garde !== 'presence' && garde !== 'renouvellement') setTri(TRI_CHEPTEL.BOUCLE);
    if (garde !== 'presence') majPrecis({ anneePresence: '' });
    if (garde !== 'renouvellement') {
      setRenouvellementAnnee(false);
      majPrecis({ anneeRenouv: '' });
    }
    if (garde !== 'semestre') {
      setSemestreCoche(false);
      majPrecis({ semestreMiseBas: '', anneeMiseBas: '', semestreSuivant: '' });
    }
    if (garde !== 'lot') setLotFiltre(null);
  };

  /** Choisit le lot de reproduction ou d'avortement (ou aucun) ; un lot choisi vide les autres cases. */
  const choisirLot = (filtre: FiltreLot | null) => {
    if (filtre) libererSauf('lot');
    setLotFiltre(filtre);
  };

  return (
    <>
      <Checkbox
        label={`${T.animauxPresents} (${nombreParFiltreLot.presence})`}
        value={triActif === TRI_CHEPTEL.ANNEE}
        onChange={(cochee) => {
          if (cochee) {
            libererSauf('presence');
            setTri(TRI_CHEPTEL.ANNEE);
          } else {
            setTri(TRI_CHEPTEL.BOUCLE);
            majPrecis({ anneePresence: '' });
          }
        }}
      />
      {triActif === TRI_CHEPTEL.ANNEE && (
        <SelectField
          label={T.annee}
          value={precis.anneePresence}
          onChange={(v) => majPrecis({ anneePresence: v })}
          options={optionsAnnees(anneesFiltres.presence, true)}
        />
      )}

      <Checkbox
        label={`${TEXTES.commun.general.renouvellement} (${nombreParFiltreLot.renouvellement})`}
        value={triActif === TRI_CHEPTEL.RENOUVELLEMENT}
        onChange={(cochee) => {
          if (cochee) {
            libererSauf('renouvellement');
            setTri(TRI_CHEPTEL.RENOUVELLEMENT);
          } else {
            setTri(TRI_CHEPTEL.BOUCLE);
            majPrecis({ anneeRenouv: '' });
            setRenouvellementAnnee(false);
          }
        }}
      />
      {triActif === TRI_CHEPTEL.RENOUVELLEMENT && (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingLeft: 16 }}>
            <Checkbox
              label={T.renouvellementTout}
              value={!renouvellementAnnee}
              onChange={(cochee) => {
                if (!cochee) return;
                setRenouvellementAnnee(false);
                majPrecis({ anneeRenouv: '' });
              }}
            />
            <Checkbox
              label={T.renouvellementAnnee}
              value={renouvellementAnnee}
              onChange={(cochee) => {
                if (cochee) setRenouvellementAnnee(true);
              }}
            />
          </View>
          {renouvellementAnnee && (
            <SelectField
              label={TEXTES.commun.general.anneeDeDesignation}
              value={precis.anneeRenouv}
              onChange={(v) => majPrecis({ anneeRenouv: v })}
              options={optionsAnnees(anneesFiltres.renouvellement, false)}
            />
          )}
        </>
      )}

      <Checkbox
        label={`${T.filtrerParSemestreMiseBas} (${nombreParFiltreLot.semestre})`}
        value={semestreCoche}
        onChange={(cochee) => {
          if (cochee) {
            libererSauf('semestre');
            setSemestreCoche(true);
          } else {
            setSemestreCoche(false);
            majPrecis({ semestreMiseBas: '', anneeMiseBas: '', semestreSuivant: '' });
          }
        }}
      />
      {semestreCoche && (
        <LigneFiltres
          gauche={
            <SelectField
              label={T.semestre}
              value={precis.semestreMiseBas}
              onChange={(v) => majPrecis({ semestreMiseBas: v })}
              options={OPTIONS_SEMESTRE}
            />
          }
          droite={
            <SelectField
              label={T.anneeDeMiseBas}
              value={precis.anneeMiseBas}
              onChange={(v) => majPrecis({ anneeMiseBas: v })}
              options={optionsAnnees(anneesFiltres.miseBas, true)}
            />
          }
        />
      )}
      {semestreCoche && (
        // Sous le menu « Semestre », dans la même colonne.
        <LigneFiltres
          gauche={
            <Checkbox
              label={T.ajouterLeSemestreSuivant}
              value={precis.semestreSuivant === 'oui'}
              // Sans semestre choisi, il n'y a pas de « suivant » à ajouter.
              disabled={precis.semestreMiseBas === ''}
              onChange={(cochee) => majPrecis({ semestreSuivant: cochee ? 'oui' : '' })}
            />
          }
        />
      )}

      <CaseLot
        label={`${T.reproduction} (${nombreParFiltreLot.reproduction})`}
        categorie={CATEGORIE_LOT.REPRODUCTION}
        filtre={lotFiltre}
        annees={anneesFiltres.reproduction}
        choisir={choisirLot}
      />
      <CaseLot
        label={`${T.avortement} (${nombreParFiltreLot.avortement})`}
        categorie={CATEGORIE_LOT.AVORTEMENT}
        filtre={lotFiltre}
        annees={anneesFiltres.avortement}
        choisir={choisirLot}
      />
    </>
  );
}
