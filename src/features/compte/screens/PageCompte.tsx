import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ChangerMotDePasse } from '@/features/compte/components/ChangerMotDePasse';
import { CarteSynchronisation } from '@/features/settings/components/CarteSynchronisation';
import { CarteSynchronisationLocale } from '@/features/sync/CarteSynchronisationLocale';
import { useRole } from '@/features/roles/context/RoleContext';
import { LIBELLE_ROLE } from '@/features/compte/components/MonCompte';
import { enregistrerPseudo, LONGUEUR_PSEUDO_MAX, lirePseudo, nomAffiche } from '@/features/compte/profil';
import { listEtablissements, type Etablissement } from '@/features/etablissements/repository';
import { appeler, lireConnexion, seDeconnecter, surDeconnexion, type Connexion } from '@/features/sync/synchronisation';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { LOCALE } from '@/shared/constants/format';
import { ROLE } from '@/shared/constants/roles';
import { ROUTES } from '@/shared/constants/routes';
import { useRouter } from 'expo-router';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { colors } from '@/shared/theme/colors';

/**
 * La page « Mon compte » : le compte de la ferme connecté sur cet appareil, son pseudo, son rôle et les exploitations auxquelles il donne accès.
 * La déconnexion se fait depuis le menu de l'avatar. En mode simple, la page a son propre titre ; le « Retour » est celui de la barre du bas.
 */
export function PageCompte() {
  const { role } = useRole();
  const router = useRouter();
  const [confirmerSessions, setConfirmerSessions] = useState(false);
  const [messageSessions, setMessageSessions] = useState<string | null>(null);
  // La date de la dernière mise à jour de l'application (Android seulement ; ailleurs, elle n'est pas connue).
  const [derniereMiseAJour, setDerniereMiseAJour] = useState<Date | null>(null);
  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const date = await Application.getLastUpdateTimeAsync();
        if (!annule && date instanceof Date) setDerniereMiseAJour(date);
      } catch {
        // Hors Android : pas de date.
      }
    })();
    return () => {
      annule = true;
    };
  }, []);
  // La version de l'application : celle de l'appareil, sinon celle de la configuration.
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null;
  const carte = { gap: 8, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const;
  const titreCarte = { fontSize: 15, fontWeight: '700', color: colors.text } as const;

  // Déconnecte toutes les sessions (tous les comptes, tous les appareils) : le compte courant revient à la connexion.
  const deconnecterToutesLesSessions = async () => {
    setConfirmerSessions(false);
    if (!connexion?.jeton) return;
    const reponse = await appeler('deconnecter-toutes-sessions', 'POST', { jeton: connexion.jeton });
    if (reponse.statut !== 200) {
      setMessageSessions(reponse.json.erreur ?? 'Action impossible.');
      return;
    }
    await seDeconnecter();
  };
  const [connexion, setConnexion] = useState<Connexion | null>(null);

  useEffect(() => {
    lireConnexion()
      .then(setConnexion)
      .catch(() => setConnexion(null));
    return surDeconnexion(() => setConnexion(null));
  }, []);

  // Le pseudo, enregistré sur le serveur (le nom d'utilisateur). Sans pseudo, l'identifiant s'affiche.
  const identifiant = connexion?.identifiant ?? '';
  const jeton = connexion?.jeton ?? '';
  const [pseudo, setPseudo] = useState<string | undefined>(undefined);
  // Le brouillon du pseudo pendant la modification ; null tant qu'on ne modifie pas.
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const [messagePseudo, setMessagePseudo] = useState<string | null>(null);
  // Le message du changement de mot de passe (succès ou erreur du serveur).
  const [messageMotDePasse, setMessageMotDePasse] = useState<string | null>(null);
  useEffect(() => {
    if (!jeton || !identifiant) return;
    lirePseudo(jeton, identifiant).then(setPseudo);
  }, [jeton, identifiant]);

  const enregistrer = async () => {
    if (brouillon === null || !jeton) return;
    const erreur = await enregistrerPseudo(jeton, identifiant, brouillon);
    if (erreur) {
      setMessagePseudo(erreur);
      return;
    }
    setMessagePseudo(null);
    setPseudo(brouillon.trim() || undefined);
    setBrouillon(null);
  };

  const [etablissements, setEtablissements] = useState<Etablissement[]>([]);
  useEffect(() => {
    listEtablissements()
      .then(setEtablissements)
      .catch(() => setEtablissements([]));
  }, []);
  // Les noms des exploitations du compte (liste locale, copie de celle du serveur). L'administrateur, sans liste, voit toutes les exploitations.
  const nomsAccessibles = connexion?.exploitations?.length
    ? connexion.exploitations.map((id) => etablissements.find((e) => e.id === id)?.nom ?? id)
    : etablissements.map((e) => e.nom);
  const libelleRole = connexion?.role ? (LIBELLE_ROLE[connexion.role] ?? connexion.role) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        {role === ROLE.BERGER ? (
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>Mon compte</Text>
        ) : null}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 16,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="person" size={26} color={colors.blanc} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{nomAffiche(pseudo, identifiant)}</Text>
            {pseudo ? <Text style={{ color: colors.textMuted }}>{identifiant}</Text> : null}
            {libelleRole ? <Text style={{ color: colors.textMuted }}>{libelleRole}</Text> : null}
          </View>
        </View>
        <View
          style={{
            gap: 8,
            padding: 16,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          {brouillon === null ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Pseudo</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setBrouillon(pseudo ?? '')}
                  style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.primary }}
                >
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>Modifier</Text>
                </Pressable>
              </View>
              <Text style={{ color: colors.textMuted }}>
                {pseudo ? pseudo : 'Aucun : c’est l’identifiant du compte qui s’affiche.'}
              </Text>
            </>
          ) : (
            <>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Pseudo</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  value={brouillon}
                  onChangeText={setBrouillon}
                  maxLength={LONGUEUR_PSEUDO_MAX}
                  placeholder={identifiant}
                  placeholderTextColor={colors.textMuted}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    color: colors.text,
                  }}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Enregistrer le pseudo"
                  onPress={enregistrer}
                  style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}
                >
                  <Ionicons name="checkmark" size={20} color={colors.blanc} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Annuler la modification"
                  onPress={() => setBrouillon(null)}
                  style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                >
                  <Ionicons name="close" size={20} color={colors.textMuted} />
                </Pressable>
              </View>
              <Text style={{ fontSize: 12, fontStyle: 'italic', color: colors.textMuted }}>
                {`${LONGUEUR_PSEUDO_MAX} caractères au plus. Laissé vide, l’identifiant reprend la main. Le pseudo est enregistré sur le serveur.`}
              </Text>
              {messagePseudo ? <Text style={{ color: colors.danger }}>{messagePseudo}</Text> : null}
            </>
          )}
        </View>
        {/* Le mot de passe : pour le modérateur et l'administrateur (le serveur le refuse pour un compte utilisateur). */}
        {connexion && (connexion.role === 'moderateur' || connexion.role === 'administrateur') ? (
          <View
            style={{
              gap: 8,
              padding: 16,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            }}
          >
            <ChangerMotDePasse titre="Mot de passe" jeton={connexion.jeton} onApres={setMessageMotDePasse} />
            {messageMotDePasse ? <Text style={{ color: colors.textMuted }}>{messageMotDePasse}</Text> : null}
          </View>
        ) : null}
        <View
          style={{
            gap: 6,
            padding: 16,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Exploitations accessibles</Text>
          {nomsAccessibles.length > 0 ? (
            nomsAccessibles.map((nom, i) => (
              <Text key={`${i}-${nom}`} style={{ color: colors.textMuted }}>
                {nom}
              </Text>
            ))
          ) : (
            <Text style={{ color: colors.textMuted }}>Aucune</Text>
          )}
        </View>
        {/* La gestion des données : la connexion au serveur de la ferme, l'envoi et la réception. */}
        <CarteSynchronisation compacte />
        {/* La copie locale : sur l'appareil, sans réseau ; elle reçoit et rend les modifications comme le serveur. */}
        <CarteSynchronisationLocale />
        {connexion && (connexion.role === 'moderateur' || connexion.role === 'administrateur') ? (
          <View style={carte}>
            <Text style={titreCarte}>Administration</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(ROUTES.ADMINISTRATION as never)}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.primary }}
              >
                <Ionicons name="people-outline" size={18} color={colors.primary} />
                <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>Comptes</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirmerSessions(true)}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.danger }}
              >
                <Ionicons name="log-out-outline" size={18} color={colors.danger} />
                <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 14 }}>Sessions</Text>
              </Pressable>
            </View>
            {messageSessions ? <Text style={{ color: colors.danger }}>{messageSessions}</Text> : null}
          </View>
        ) : null}
        <View style={carte}>
          <Text style={titreCarte}>Application</Text>
          {version ? <Text style={{ color: colors.textMuted }}>Version {version}</Text> : null}
          {derniereMiseAJour ? (
            <Text style={{ color: colors.textMuted }}>Dernière mise à jour : {derniereMiseAJour.toLocaleString(LOCALE)}</Text>
          ) : null}
        </View>
        <ConfirmModal
          visible={confirmerSessions}
          title="Déconnecter toutes les sessions"
          message="Voulez-vous vraiment déconnecter tous les comptes et tous les appareils ? Vous serez déconnecté aussi."
          confirmLabel="Déconnecter tout"
          onCancel={() => setConfirmerSessions(false)}
          onConfirm={deconnecterToutesLesSessions}
        />
      </ScrollView>
    </View>
  );
}
