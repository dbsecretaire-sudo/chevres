import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { appeler, lireConnexion, seDeconnecter, type Connexion } from '@/features/sync/synchronisation';
import { ChangerMotDePasse } from '@/features/compte/components/ChangerMotDePasse';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { SelectField } from '@/shared/components/SelectField';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';

/** Un compte, tel que le serveur le renvoie : ses exploitations (identifiants techniques) ; l'administrateur les voit toutes. */
interface Compte {
  identifiant: string;
  role: string;
  /** Le nom d'utilisateur (affiché à la place de l'adresse dans les saisies et les modifications), s'il est donné. */
  nom?: string | null;
  exploitations: string[];
}

/** Une exploitation (un établissement) : son identifiant technique, et son nom, celui qu'on affiche. */
interface Exploitation {
  etablissement: string;
  nom: string;
}

/**
 * Un compte tel que reçu. Un serveur qui n'a pas encore les exploitations multiples ne renvoie que « etablissement » : on le prend alors
 * comme seule exploitation, pour que l'écran ne plante pas.
 */
function versCompte(recu: Partial<Compte> & { etablissement?: string | null }): Compte {
  return {
    identifiant: recu.identifiant ?? '',
    role: recu.role ?? 'utilisateur',
    nom: recu.nom ?? null,
    exploitations: recu.exploitations ?? (recu.etablissement ? [recu.etablissement] : []),
  };
}

/** Le nom affiché d'une exploitation, à partir de son identifiant (l'identifiant seul si le nom n'est pas connu). */
function nomDe(exploitations: Exploitation[], identifiant: string): string {
  return exploitations.find((e) => e.etablissement === identifiant)?.nom ?? identifiant;
}

type Role = 'administrateur' | 'moderateur' | 'utilisateur';

/** Les rôles qu'on peut donner, selon le rôle de celui qui gère : un utilisateur ne se donne que « utilisateur », etc. */
const ROLES_DONNABLES: Record<Role, { valeur: Role; libelle: string }[]> = {
  utilisateur: [{ valeur: 'utilisateur', libelle: 'Utilisateur' }],
  moderateur: [
    { valeur: 'utilisateur', libelle: 'Utilisateur' },
    { valeur: 'moderateur', libelle: 'Modérateur' },
  ],
  administrateur: [
    { valeur: 'utilisateur', libelle: 'Utilisateur' },
    { valeur: 'moderateur', libelle: 'Modérateur' },
    { valeur: 'administrateur', libelle: 'Administrateur' },
  ],
};

const LIBELLE_ROLE: Record<string, string> = { administrateur: 'Administrateur', moderateur: 'Modérateur', utilisateur: 'Utilisateur' };

/**
 * L'administration : les comptes, leur rôle et leurs exploitations, et le mot de passe. Les saisies à valider ont leur propre page
 * (Plus › Saisies à valider). Chacun voit son propre compte ; le modérateur et l'administrateur voient en plus les comptes de leurs
 * exploitations (ou tous, pour l'administrateur).
 */
export default function Administration() {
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
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Connecte-toi pour gérer les comptes.</Text>
      </View>
    );
  }
  return <Gestion connexion={connexion} roleDuViewer={normaliserRole(connexion.role)} />;
}

/** Un rôle inconnu, ou absent sur un serveur ancien, est traité comme modérateur. Un utilisateur reste utilisateur. */
function normaliserRole(role: string | undefined): Role {
  if (role === 'administrateur' || role === 'utilisateur') return role;
  return 'moderateur';
}

function Gestion({ connexion, roleDuViewer }: { connexion: Connexion; roleDuViewer: Role }) {
  const { jeton } = connexion;
  const [comptes, setComptes] = useState<Compte[]>([]);
  const [exploitationsConnues, setExploitationsConnues] = useState<Exploitation[]>([]);
  const [selection, setSelection] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  /** La confirmation avant de déconnecter toutes les sessions. */
  const [confirmerSessions, setConfirmerSessions] = useState(false);

  const charger = useCallback(async () => {
    const reponses = await Promise.all([appeler('utilisateurs', 'GET', { jeton }), appeler('exploitations', 'GET', { jeton })]);
    const [comptesReponse, exploitationsReponse] = reponses;
    if (comptesReponse.statut === 200) setComptes((comptesReponse.json.utilisateurs ?? []).map(versCompte));
    // La liste des exploitations n'est qu'un choix de cases : si le serveur ne la donne pas, on n'affiche pas d'erreur (les exploitations du compte restent visibles).
    setExploitationsConnues(
      exploitationsReponse.statut === 200
        ? (exploitationsReponse.json.exploitations ?? []).map((e: { etablissement: string; nom?: string }) => ({
            etablissement: e.etablissement,
            nom: e.nom || e.etablissement,
          }))
        : [],
    );
    setMessage(comptesReponse.statut === 200 ? null : (comptesReponse.json.erreur ?? 'Chargement impossible.'));
  }, [jeton]);

  // Chargement à chaque retour sur la page, puis après chaque action.
  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  /** Déconnecte toutes les sessions (tous les comptes, tous les appareils). La session de l'administrateur en fait partie : cet appareil revient à la connexion. */
  const deconnecterToutesLesSessions = async () => {
    setConfirmerSessions(false);
    const reponse = await appeler('deconnecter-toutes-sessions', 'POST', { jeton });
    if (reponse.statut !== 200) {
      setMessage(reponse.json.erreur ?? 'Action impossible.');
      return;
    }
    await seDeconnecter();
  };

  // Les comptes triés par ordre alphabétique (sans tenir compte des majuscules).
  const comptesTries = [...comptes].sort((a, b) => a.identifiant.localeCompare(b.identifiant, 'fr', { sensitivity: 'base' }));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} style={{ backgroundColor: colors.background }}>
      {message ? <Text style={{ color: colors.danger }}>{message}</Text> : null}

      <View style={{ gap: 4 }}>
        <Text style={commonStyles.cardTitle}>Comptes</Text>
        <Text style={commonStyles.muted}>Touche un compte pour voir son rôle et ses exploitations.</Text>
      </View>
      <View style={[carte, { padding: 6, gap: 4 }]}>
        {comptesTries.map((compte) => {
          const selectionne = compte.identifiant === selection;
          const exploitations =
            compte.role === 'administrateur' ? 'Toutes les exploitations' : compte.exploitations.map((id) => nomDe(exploitationsConnues, id)).join(', ');
          // Le compte se déplie sur place, sous sa ligne : rôle, exploitations et « Enregistrer » apparaissent dessous, administrateur compris.
          return (
            <View key={compte.identifiant} style={{ borderRadius: 10, backgroundColor: colors.surface, overflow: 'hidden' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: selectionne }}
                onPress={() => setSelection(selectionne ? null : compte.identifiant)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12 }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontWeight: '700', color: colors.text }} numberOfLines={1}>
                    {compte.identifiant}
                    {compte.identifiant === connexion.identifiant ? '  · moi' : ''}
                  </Text>
                  <Text style={commonStyles.muted} numberOfLines={1}>
                    {LIBELLE_ROLE[compte.role] ?? compte.role}
                    {exploitations ? ` · ${exploitations}` : ''}
                  </Text>
                </View>
                <Ionicons name={selectionne ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
              </Pressable>
              {selectionne ? (
                <View style={{ paddingHorizontal: 12, paddingBottom: 14 }}>
                  <DetailCompte
                    key={compte.identifiant}
                    compte={compte}
                    roleDuViewer={roleDuViewer}
                    estMoi={compte.identifiant === connexion.identifiant}
                    jeton={jeton}
                    exploitationsConnues={exploitationsConnues}
                    onApres={async (erreur) => {
                      setMessage(erreur ?? null);
                      await charger();
                    }}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
        {comptesTries.length === 0 ? <Text style={[commonStyles.muted, { padding: 12 }]}>Aucun compte à afficher.</Text> : null}
      </View>

      {roleDuViewer === 'administrateur' ? (
        <View style={{ gap: 6, marginTop: 8 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setConfirmerSessions(true)}
            style={[bouton, { borderWidth: 1, borderColor: colors.danger, alignSelf: 'flex-start' }]}
          >
            <Text style={{ color: colors.danger, fontWeight: '700' }}>Déconnecter toutes les sessions</Text>
          </Pressable>
          <Text style={commonStyles.muted}>Tous les comptes et tous les appareils, le vôtre compris, devront se reconnecter.</Text>
        </View>
      ) : null}

      <ConfirmModal
        visible={confirmerSessions}
        title="Déconnecter toutes les sessions"
        message="Voulez-vous vraiment déconnecter tous les comptes et tous les appareils ? Vous serez déconnecté aussi."
        confirmLabel="Déconnecter tout"
        onCancel={() => setConfirmerSessions(false)}
        onConfirm={deconnecterToutesLesSessions}
      />
    </ScrollView>
  );
}

/** Le détail du compte déplié : son rôle, ses exploitations, « Enregistrer », et (pour soi, si on est modérateur ou administrateur) son mot de passe. */
function DetailCompte({
  compte,
  roleDuViewer,
  estMoi,
  jeton,
  exploitationsConnues,
  onApres,
}: {
  compte: Compte;
  roleDuViewer: Role;
  estMoi: boolean;
  jeton: string;
  exploitationsConnues: Exploitation[];
  onApres: (erreur?: string) => Promise<void>;
}) {
  const [role, setRole] = useState<string>(compte.role);
  // Les exploitations du compte, cochées dans la liste (un compte peut en avoir plusieurs).
  const [exploitationsChoisies, setExploitationsChoisies] = useState<string[]>(compte.exploitations);
  // Seul l'administrateur donne l'exploitation, et seulement aux comptes qui ne sont pas administrateurs.
  const peutChoisirExploitations = roleDuViewer === 'administrateur' && role !== 'administrateur';
  // La liste : les exploitations enregistrées sur le serveur, par leur nom.
  const choix = [...exploitationsConnues].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));

  // Le nom d'utilisateur : celui qu'on voit dans les saisies et les modifications, à la place de l'adresse du compte.
  const [nomUtilisateur, setNomUtilisateur] = useState<string>(compte.nom ?? '');

  const enregistrer = async () => {
    const reponseNom = await appeler('nommer', 'POST', { jeton, corps: { identifiant: compte.identifiant, nom: nomUtilisateur.trim() } });
    if (reponseNom.statut !== 200) {
      await onApres(reponseNom.json.erreur ?? 'Enregistrement du nom impossible.');
      return;
    }
    const reponse = await appeler('affecter', 'POST', {
      jeton,
      corps: {
        identifiant: compte.identifiant,
        role,
        ...(roleDuViewer === 'administrateur'
          ? { exploitations: role === 'administrateur' ? [] : exploitationsChoisies }
          : {}),
      },
    });
    await onApres(reponse.statut === 200 ? undefined : (reponse.json.erreur ?? 'Enregistrement impossible.'));
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={separation}>
        <Text style={titreSection}>Nom d’utilisateur</Text>
        <Text style={commonStyles.muted}>Affiché à la place de l’adresse dans les saisies et les modifications.</Text>
        <TextInput
          value={nomUtilisateur}
          onChangeText={setNomUtilisateur}
          placeholder="Ex. Joseph"
          placeholderTextColor={colors.textMuted}
          maxLength={80}
          style={{ backgroundColor: colors.background, borderRadius: 10, borderWidth: 1, borderColor: colors.border, padding: 10, color: colors.text }}
        />
      </View>

      <View style={separation}>
        <Text style={titreSection}>Rôle</Text>
        {/* Le rôle se choisit dans un menu déroulant : seulement les rôles que celui qui gère peut donner. */}
        <SelectField<string> label="" value={role} onChange={setRole} options={ROLES_DONNABLES[roleDuViewer].map((r) => ({ value: r.valeur, label: r.libelle }))} />
      </View>

      <View style={separation}>
        <Text style={titreSection}>Exploitations</Text>
        {peutChoisirExploitations ? (
          choix.length === 0 ? (
            <Text style={commonStyles.muted}>Aucune exploitation enregistrée sur le serveur.</Text>
          ) : role === 'utilisateur' ? (
            <SelectField<string>
              label=""
              value={exploitationsChoisies[0] ?? ''}
              onChange={(id) => setExploitationsChoisies(id ? [id] : [])}
              options={choix.map((e) => ({ value: e.etablissement, label: e.nom }))}
            />
          ) : (
            <View style={{ gap: 4 }}>
              {choix.map((e) => {
                const coche = exploitationsChoisies.includes(e.etablissement);
                return (
                  <Pressable
                    key={e.etablissement}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: coche }}
                    onPress={() =>
                      setExploitationsChoisies((actuelles) =>
                        coche ? actuelles.filter((id) => id !== e.etablissement) : [...actuelles, e.etablissement],
                      )
                    }
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}
                  >
                    <Ionicons name={coche ? 'checkbox' : 'square-outline'} size={22} color={coche ? colors.primary : colors.textMuted} />
                    <Text style={{ color: colors.text }}>{e.nom}</Text>
                  </Pressable>
                );
              })}
            </View>
          )
        ) : (
          <Text style={{ color: colors.text }}>
            {role === 'administrateur'
              ? 'Toutes les exploitations (administrateur).'
              : compte.exploitations.length > 0
                ? compte.exploitations.map((id) => nomDe(exploitationsConnues, id)).join(', ')
                : 'Aucune exploitation.'}
          </Text>
        )}
      </View>

      {estMoi && roleDuViewer !== 'utilisateur' ? (
        <View style={separation}>
          <ChangerMotDePasse titre="Mon mot de passe" jeton={jeton} onApres={onApres} />
        </View>
      ) : null}

      <Pressable accessibilityRole="button" onPress={enregistrer} style={[bouton, { backgroundColor: colors.primary, alignItems: 'center' }]}>
        <Text style={{ color: colors.blanc, fontWeight: '700' }}>Enregistrer</Text>
      </Pressable>
    </View>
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

/** Une section du détail : un trait au-dessus, pour séparer les blocs. */
const separation = { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 } as const;

const titreSection = { fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' } as const;

const bouton = { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999 } as const;
