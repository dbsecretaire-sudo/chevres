import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, Text, View } from 'react-native';
import { Screen } from '@/shared/components/ScreenList';
import { BlocLignes } from '@/shared/components/BlocListe';
import { Button } from '@/shared/components/Button';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { InfoModal } from '@/shared/components/InfoModal';
import { Fab } from '@/shared/components/Fab';
import { CarteEtablissement } from '@/features/etablissements/components/CarteEtablissement';
import { FormulaireEtablissement } from '@/features/etablissements/components/FormulaireEtablissement';
import type { DonneesEtablissement, Etablissement } from '@/features/etablissements/repository';
import { TableauEtablissements } from '@/features/etablissements/components/TableauEtablissements';
import { useDispositionComptable } from '@/shared/hooks/useDispositionComptable';
import { MonCompte } from '@/features/compte/components/MonCompte';
import { styles } from '@/shared/styles/etablissements/SelecteurEtablissement.styles';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

interface Props {
  etablissements: Etablissement[];
  actifId: string;
  /** Vrai pour l'administrateur seul : il crée, modifie et supprime les établissements. */
  peutGerer: boolean;
  onChoisir: (id: string) => void;
  onCreer: (donnees: DonneesEtablissement) => Promise<void>;
  onModifier: (id: string, donnees: DonneesEtablissement) => Promise<void>;
  onSupprimer: (id: string) => Promise<void>;
  onFermer: () => void;
}

/** Ce que l'écran affiche : la liste des cartes, le formulaire de création, ou celui d'un établissement. */
type Mode = { type: 'liste' } | { type: 'creation' } | { type: 'edition'; id: string };

/** Écran de choix de l'établissement : cartes, bouton « + » pour en créer, crayon pour modifier. */
export function SelecteurEtablissement({
  etablissements,
  actifId,
  peutGerer,
  onChoisir,
  onCreer,
  onModifier,
  onSupprimer,
  onFermer,
}: Props) {
  const [mode, setMode] = useState<Mode>({ type: 'liste' });
  // Le poste de comptabilité (affichage sobre, grande fenêtre) : les établissements en tableau.
  const comptable = useDispositionComptable();
  const [aSupprimer, setASupprimer] = useState<Etablissement | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [creationEnCours, setCreationEnCours] = useState(false);

  // Plus de bouton « Retour » : le bouton retour d'Android revient à la liste, puis ferme l'écran.
  useEffect(() => {
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      if (mode.type === 'liste') onFermer();
      else setMode({ type: 'liste' });
      return true;
    });
    return () => abonnement.remove();
  }, [mode.type, onFermer]);

  const t = TEXTES.etablissements.selecteurEtablissement;
  const enEdition = mode.type === 'edition' ? etablissements.find((e) => e.id === mode.id) : undefined;
  const dernier = etablissements.length <= 1;

  return (
    <Screen scroll={false} avecBordBas>
      {/* « handled » : avec le clavier ouvert, un seul appui sur « Créer » suffit (sinon le premier ne fait que fermer le clavier). */}
      <ScrollView
        style={commonStyles.flex1}
        contentContainerStyle={styles.contenu}
        keyboardShouldPersistTaps="handled"
      >
        {/* Le titre, et à sa droite le compte (sans l'option « Changer de mode » : on est sur le choix de l'établissement). */}
        <View style={[styles.top, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <Text style={[commonStyles.heading, { flex: 1 }]}>{t.choisirUnEtablissement}</Text>
          <MonCompte sansGestionDuCompte />
        </View>

        {mode.type === 'creation' && (
          <FormulaireEtablissement
            titre={t.nouvelEtablissement}
            libelleValider={t.creerEtOuvrir}
            enCours={creationEnCours}
            onValider={async (donnees) => {
              if (creationEnCours) return;
              setCreationEnCours(true);
              try {
                await onCreer(donnees);
              } catch (e: any) {
                setErreur(e?.message ?? String(e));
              } finally {
                setCreationEnCours(false);
              }
            }}
            onAnnuler={() => setMode({ type: 'liste' })}
          />
        )}

        {enEdition && (
          <>
            <FormulaireEtablissement
              initial={enEdition}
              titre={t.modifierLEtablissement}
              libelleValider={TEXTES.commun.general.enregistrer}
              onValider={async (donnees) => {
                try {
                  await onModifier(enEdition.id, donnees);
                  setMode({ type: 'liste' });
                } catch (e: any) {
                  setErreur(e?.message ?? String(e));
                }
              }}
              onAnnuler={() => setMode({ type: 'liste' })}
            />
            {dernier && <Text style={commonStyles.muted}>{t.auMoinsUnEtablissement}</Text>}
            <Button
              style={styles.supprimer}
              variant="danger"
              label={t.supprimerCetEtablissement}
              disabled={dernier}
              onPress={() => setASupprimer(enEdition)}
            />
          </>
        )}

        {mode.type === 'liste' && (
          comptable ? (
            <TableauEtablissements
              etablissements={etablissements}
              actifId={actifId}
              onChoisir={onChoisir}
              onModifier={peutGerer ? (id) => setMode({ type: 'edition', id }) : undefined}
            />
          ) : (
          <>
            <BlocLignes>
              {etablissements.map((e) => (
                <CarteEtablissement
                  key={e.id}
                  etablissement={e}
                  actif={e.id === actifId}
                  onChoisir={() => onChoisir(e.id)}
                  onModifier={peutGerer ? () => setMode({ type: 'edition', id: e.id }) : undefined}
                />
              ))}
            </BlocLignes>
          </>
          )
        )}
      </ScrollView>

      {mode.type === 'liste' && peutGerer && (
        <Fab
          options={[
            {
              label: t.ajouterUnEtablissement,
              icon: 'add-circle',
              onPress: () => setMode({ type: 'creation' }),
            },
          ]}
        />
      )}

      <InfoModal
        visible={!!erreur}
        title={t.creationImpossible}
        message={erreur ?? undefined}
        onClose={() => setErreur(null)}
      />

      <ConfirmModal
        visible={!!aSupprimer}
        title={t.supprimerCetEtablissementQuestion}
        message={t.toutesLesDonneesLocalesDe(aSupprimer?.nom ?? '')}
        confirmLabel={TEXTES.commun.general.supprimerDefinitivement}
        onCancel={() => setASupprimer(null)}
        onConfirm={async () => {
          const cible = aSupprimer;
          setASupprimer(null);
          try {
            if (cible) await onSupprimer(cible.id);
          } catch (e: any) {
            setErreur(e?.message ?? String(e));
          }
          setMode({ type: 'liste' });
        }}
      />
    </Screen>
  );
}
