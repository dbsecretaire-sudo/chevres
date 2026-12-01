import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { appeler, exploitationDeLaConnexion, lireConnexion, type Connexion } from '@/features/sync/synchronisation';
import { recevoirChangements } from '@/features/sync/moteur';
import { libelleZone, resumerSaisie } from '@/features/administration/services/resumeSaisie';
import { DetailDeLaSaisie, type SaisieAffichee } from '@/features/administration/components/DetailDeLaSaisie';
import { DetailNaissanceEnregistree } from '@/features/administration/components/DetailNaissanceEnregistree';
import { alertesMiseBas, misesBasRecentes } from '@/features/administration/services/miseBasRecente';
import { lignesDeNaissance, naissanceDeLaSaisie } from '@/features/administration/services/naissanceSaisie';
import { regrouperSaisies, saisieDuGroupe } from '@/features/administration/services/groupesDeSaisies';
import { datesDesMisesBasParMere, naissancesDeLaMere, resolveChevreIdParBoucle } from '@/features/cheptel/repository/chevres';
import type { Chevre } from '@/features/cheptel/types';
import { noterOrigine } from '@/shared/navigation/origineRetour';
import { ROUTES } from '@/shared/constants/routes';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';

/** Une saisie d'utilisateur qui attend la validation du modérateur. */
interface Attente {
  id: number;
  zone: string;
  identifiant: string;
  /** La fiche que la saisie veut écrire, et la fiche telle qu'elle est sur le serveur (pour dire ce qui change). */
  contenu: unknown;
  actuel: unknown;
  auteur: string;
  cree_le: string;
}

/** Une saisie décidée (validée ou refusée), telle que l'historique la reçoit. */
interface DecisionPassee {
  id: number;
  zone: string;
  identifiant: string;
  auteur: string;
  actuel: unknown;
  contenu: unknown;
  decision: 'validee' | 'refusee';
  decide_par: string;
  decide_le: string;
}

type Role = 'administrateur' | 'moderateur' | 'utilisateur';

/** Un rôle inconnu, ou absent sur un serveur ancien, est traité comme modérateur. Un utilisateur reste utilisateur. */
function normaliserRole(role: string | undefined): Role {
  if (role === 'administrateur' || role === 'utilisateur') return role;
  return 'moderateur';
}

/**
 * Les saisies à valider : celles des utilisateurs (et les saisies du mode normal) attendent ici la décision du modérateur. Chaque envoi
 * (les jumeaux d'une même naissance) ne fait qu'une carte ; une naissance ouvre la fiche de la mère et le détail de ce qui est déjà enregistré.
 * Réservé au modérateur et à l'administrateur.
 */
export default function SaisiesAValider() {
  const [connexion, setConnexion] = useState<Connexion | null | undefined>(undefined);
  useEffect(() => {
    lireConnexion()
      .then(setConnexion)
      .catch(() => setConnexion(null));
  }, []);
  if (connexion === undefined) return null;
  if (!connexion) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.background }}>
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Connecte-toi pour voir les saisies à valider.</Text>
      </View>
    );
  }
  const roleDuViewer = normaliserRole(connexion.role);
  if (roleDuViewer === 'utilisateur') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.background }}>
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Réservé au modérateur et à l’administrateur.</Text>
      </View>
    );
  }
  return <Saisies jeton={connexion.jeton} />;
}

function Saisies({ jeton }: { jeton: string }) {
  const [attentes, setAttentes] = useState<Attente[]>([]);
  /** Les dates de mise bas connues de chaque mère (cet appareil) : elles déclenchent l'alerte d'une naissance trop proche. */
  const [misesBas, setMisesBas] = useState<Record<string, string[]>>({});
  /** La naissance déjà enregistrée dont on regarde le détail (la mère et ses petits à la date de l'alerte). */
  const [naissanceOuverte, setNaissanceOuverte] = useState<{ mere: string; naissances: Chevre[] } | null>(null);
  /** Les saisies déjà décidées : la naissance enregistrée se retrouve dans sa validation (son auteur, son heure). */
  const [decisionsPassees, setDecisionsPassees] = useState<DecisionPassee[]>([]);
  /** La décision dont on regarde le détail : la même fenêtre que dans l'historique. */
  const [decisionOuverte, setDecisionOuverte] = useState<SaisieAffichee | null>(null);
  const router = useRouter();
  /** La saisie dont on regarde le détail (la fenêtre s'ouvre quand elle n'est pas vide). */
  const [detail, setDetail] = useState<Attente | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const attentesReponse = await appeler('attentes', 'GET', {
      jeton,
      parametres: `&etablissement=${await exploitationDeLaConnexion()}`,
    });
    if (attentesReponse.statut === 200) setAttentes(attentesReponse.json.attentes ?? []);
    setMisesBas(await datesDesMisesBasParMere());
    const historique = await appeler('attentes-historique', 'GET', {
      jeton,
      parametres: `&etablissement=${await exploitationDeLaConnexion()}`,
    });
    if (historique.statut === 200) setDecisionsPassees(historique.json.decisions ?? []);
    setMessage(attentesReponse.statut === 200 ? null : (attentesReponse.json.erreur ?? 'Chargement impossible.'));
  }, [jeton]);

  // Chargement à chaque retour sur la page (elle reste ouverte en arrière-plan : sans cela, les saisies arrivées entre-temps n'apparaissent pas), puis après chaque action.
  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  /** Les alertes d'une saisie (une mère qui a déjà mis bas dans les six mois) : elles passent les boutons en orange. */
  const alertesDe = (a: Attente) => alertesMiseBas(a.actuel, a.contenu, a.cree_le, misesBas);

  /** Ouvre le détail de la naissance déjà enregistrée de la mère, aux dates de l'alerte. */
  const ouvrirDetailNaissance = async (mere: string, creeLe: string) => {
    const dates = misesBasRecentes(misesBas[mere] ?? [], creeLe);
    // La naissance déjà validée : sa décision s'ouvre comme dans l'historique (l'auteur, la validation, l'heure).
    const decision = decisionsPassees.find((d) => {
      if (d.decision !== 'validee') return false;
      const naissance = naissanceDeLaSaisie(d.actuel, d.contenu);
      return naissance?.mere === mere && naissance.dates.some((date) => dates.includes(date));
    });
    if (decision) {
      setDecisionOuverte({
        zone: decision.zone,
        contenu: decision.contenu,
        actuel: decision.actuel,
        auteur: decision.auteur,
        cree_le: `Validée par ${decision.decide_par} le ${decision.decide_le}`,
      });
      return;
    }
    const naissances = await naissancesDeLaMere(mere, dates);
    setNaissanceOuverte({ mere, naissances });
  };

  /** Ouvre la fiche de la mère (la chèvre de la naissance) : sa flèche de retour ramène à cette page. */
  const ouvrirFicheMere = async (boucle: string) => {
    const id = await resolveChevreIdParBoucle(boucle);
    if (!id) {
      setMessage(`La chèvre n° ${boucle} n’est pas dans le cheptel de cet appareil.`);
      return;
    }
    noterOrigine(ROUTES.SAISIES_A_VALIDER, ROUTES.ficheChevre(id));
    router.push(ROUTES.ficheChevre(id) as never);
  };

  /** Valide ou refuse une saisie (tout son envoi), puis recharge la liste. */
  const decider = async (action: 'valider' | 'refuser', ids: number[]) => {
    const reponse = await appeler(action, 'POST', {
      jeton,
      parametres: `&etablissement=${await exploitationDeLaConnexion()}`,
      corps: { ids },
    });
    setMessage(reponse.statut === 200 ? null : (reponse.json.erreur ?? 'Action impossible.'));
    // Validée ou refusée : cet appareil reçoit tout de suite la version du serveur. Refusée, la saisie disparaît de sa copie locale ; validée, elle y apparaît
    // (sinon elle n'arrive qu'à la prochaine synchronisation).
    if (reponse.statut === 200) await recevoirChangements().catch(() => undefined);
    await charger();
  };

  /** Le bouton « Fiche <boucle de la mère> » d'une naissance : il ouvre la fiche de la mère. */
  const boutonFiche = (mere: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => ouvrirFicheMere(mere)}
      style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingVertical: 4, paddingHorizontal: 10 }}
    >
      <Text style={{ color: colors.text, fontWeight: '600' }}>Fiche {mere}</Text>
    </Pressable>
  );

  /** Les saisies en attente, un envoi par carte (les jumeaux d'une même saisie ne font qu'une carte). */
  const groupesAttentes = regrouperSaisies(attentes).map((membres) => ({ membres, attente: saisieDuGroupe(membres) }));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} style={{ backgroundColor: colors.background }}>
      {message ? <Text style={{ color: colors.danger }}>{message}</Text> : null}

      <View style={{ gap: 10 }}>
        <View style={[commonStyles.rowSpaceBetween, { alignItems: 'center' }]}>
          <Text style={commonStyles.cardTitle}>Saisies à valider</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(ROUTES.ADMINISTRATION_HISTORIQUE as never)}
            style={[bouton, { borderWidth: 1, borderColor: colors.primary }]}
          >
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Historique</Text>
          </Pressable>
        </View>
        {attentes.length === 0 ? <Text style={commonStyles.muted}>Aucune saisie en attente.</Text> : null}
        {groupesAttentes.map(({ membres, attente }) => (
          <View key={attente.id} style={carte}>
            {/* Le résumé et le bouton « Fiche » de la mère, côte à côte : le bouton se met à droite, sur la ligne de la boucle. */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              {/* Un appui sur le résumé ouvre toutes les informations de la saisie. */}
              <Pressable accessibilityRole="button" onPress={() => setDetail(attente)} style={{ gap: 8, flex: 1 }}>
                {/* Une naissance se lit par sa mère, sa date et son sexe (sans titre ni « Nouvelle fiche ») ; les autres saisies gardent leur résumé. */}
                {lignesDeNaissance(attente.actuel, attente.contenu) ? (
                  (lignesDeNaissance(attente.actuel, attente.contenu) ?? []).map((ligne) => (
                    <Text key={ligne.libelle} style={{ color: colors.text }}>
                      {ligne.libelle} : {ligne.valeur}
                    </Text>
                  ))
                ) : (
                  <>
                    <Text style={{ fontWeight: '700', color: colors.text }}>{libelleZone(attente.zone)}</Text>
                    {resumerSaisie(attente.zone, attente.actuel, attente.contenu).map((ligne, i) => (
                      <Text key={`${i}-${ligne}`} style={{ color: colors.text }}>
                        • {ligne}
                      </Text>
                    ))}
                  </>
                )}
              </Pressable>
              {naissanceDeLaSaisie(attente.actuel, attente.contenu)
                ? boutonFiche(naissanceDeLaSaisie(attente.actuel, attente.contenu)?.mere ?? '')
                : null}
            </View>
            {/* L'alerte pleine largeur : son bouton « Détail naissance » se met à droite de la carte. */}
            {alertesDe(attente).map((alerte) => (
              <View key={alerte} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ color: colors.warning, fontWeight: '600', flex: 1 }}>{alerte}</Text>
                {naissanceDeLaSaisie(attente.actuel, attente.contenu) ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      ouvrirDetailNaissance(naissanceDeLaSaisie(attente.actuel, attente.contenu)?.mere ?? '', attente.cree_le)
                    }
                    style={{ borderWidth: 1, borderColor: colors.warning, borderRadius: 10, paddingVertical: 4, paddingHorizontal: 10 }}
                  >
                    <Text style={{ color: colors.warning, fontWeight: '700' }}>Détail naissance</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
            <View style={commonStyles.row}>
              <Pressable
                accessibilityRole="button"
                onPress={() => decider('valider', membres.map((m) => m.id))}
                style={[bouton, { backgroundColor: alertesDe(attente).length > 0 ? colors.warning : colors.primary }]}
              >
                <Text style={{ color: colors.blanc, fontWeight: '700' }}>Valider</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => decider('refuser', membres.map((m) => m.id))}
                style={[bouton, { borderWidth: 1, borderColor: colors.danger }]}
              >
                <Text style={{ color: colors.danger, fontWeight: '700' }}>Refuser</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      {decisionOuverte ? (
        <DetailDeLaSaisie attente={decisionOuverte} onFermer={() => setDecisionOuverte(null)} titreNouvelleFiche="Naissance enregistrée" />
      ) : null}
      {naissanceOuverte ? (
        <DetailNaissanceEnregistree
          mere={naissanceOuverte.mere}
          naissances={naissanceOuverte.naissances}
          onFermer={() => setNaissanceOuverte(null)}
        />
      ) : null}
      {detail ? (
        <DetailDeLaSaisie
          attente={detail}
          onFermer={() => setDetail(null)}
          avertissements={alertesMiseBas(detail.actuel, detail.contenu, detail.cree_le, misesBas)}
        />
      ) : null}
    </ScrollView>
  );
}

const carte = {
  backgroundColor: colors.surface,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: colors.border,
  padding: 14,
  gap: 14,
} as const;

const bouton = { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999 } as const;
