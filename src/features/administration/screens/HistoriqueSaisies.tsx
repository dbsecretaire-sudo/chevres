import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { appeler, exploitationDeLaConnexion, lireConnexion } from '@/features/sync/synchronisation';
import { DetailDeLaSaisie, type SaisieAffichee } from '@/features/administration/components/DetailDeLaSaisie';
import {
  boucleDeLaModification,
  categorieDeLaZone,
  evenementDeLaModification,
  libelleZone,
  natureDeLaModification,
  resumerSaisie,
  type CategorieDeZone,
} from '@/features/administration/services/resumeSaisie';
import { lignesDeNaissance, naissanceDeLaSaisie } from '@/features/administration/services/naissanceSaisie';
import { resolveChevreIdParBoucle } from '@/features/cheptel/repository/chevres';
import { noterOrigine } from '@/shared/navigation/origineRetour';
import { ROUTES } from '@/shared/constants/routes';
import { regrouperSaisies, saisieDuGroupe } from '@/features/administration/services/groupesDeSaisies';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';
import { BlocListe, separationBloc } from '@/shared/components/BlocListe';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';

/** Le jaune de l'étiquette de boucle, comme dans la liste du cheptel. */
const JAUNE_BOUCLE = '#E8C547';

/** Une saisie décidée (validée ou refusée) : ce qu'elle était, et qui a décidé. */
interface Decision {
  id: number;
  zone: string;
  identifiant: string;
  contenu: unknown;
  actuel: unknown;
  auteur: string;
  decision: 'validee' | 'refusee';
  decide_par: string;
  decide_le: string;
  /** L'heure de la saisie (absente pour les décisions d'avant l'ajout de cette donnée : on affiche alors l'heure de la décision). */
  cree_le?: string | null;
  /** Les noms d'utilisateur (affichés à la place des adresses), s'ils sont donnés. */
  auteur_nom?: string | null;
  decide_par_nom?: string | null;
}

const LIBELLE_DECISION = { validee: 'Validée', refusee: 'Refusée' } as const;

/** Toutes les valeurs d'une donnée, à plat : les textes, les nombres et les noms des champs (pour que la recherche les trouve). */
function valeursDe(valeur: unknown, sortie: string[] = []): string[] {
  if (valeur === null || valeur === undefined) return sortie;
  if (typeof valeur === 'object') {
    if (Array.isArray(valeur)) valeur.forEach((v) => valeursDe(v, sortie));
    else
      for (const [cle, v] of Object.entries(valeur)) {
        sortie.push(cle);
        valeursDe(v, sortie);
      }
    return sortie;
  }
  sortie.push(String(valeur));
  return sortie;
}

/** La date de décision sous les formes qu'on tape : 2026-11-13 17:09:59, 13/11/2026 et 13/11/26. */
function formesDeLaDate(date: string): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? [date, `${m[3]}/${m[2]}/${m[1]}`, `${m[3]}/${m[2]}/${m[1].slice(2)}`] : [date];
}

/** La date et l'heure d'une décision, comme on les lit : « 04/12/2026 à 12:03 » (« 2026-12-04 12:03:53 » en entrée). */
function dateEtHeure(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]} à ${m[4]}:${m[5]}` : s;
}

/** La date et l'heure d'envoi de la saisie, quand le serveur les donne (sinon rien : les anciennes décisions n'en ont pas). */
function envoiDeLaSaisie(saisieLe: string | null | undefined): string | null {
  return saisieLe ? `Envoyée le ${dateEtHeure(saisieLe)}` : null;
}

/** Sans accents ni majuscules : « oriolacci » trouve « Oriolacci », « validee » trouve « Validée ». */
const normaliser = (texte: string): string => texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Tout ce qu'une décision porte, où la recherche regarde : zone, compte, auteur, décideur, date, décision, données lues et écrites. */
function texteDeRecherche(d: Decision): string {
  return [
    libelleZone(d.zone),
    d.zone,
    d.identifiant,
    d.auteur,
    d.auteur_nom ?? '',
    d.decide_par,
    d.decide_par_nom ?? '',
    LIBELLE_DECISION[d.decision],
    d.decision,
    ...formesDeLaDate(d.decide_le),
    ...resumerSaisie(d.zone, d.actuel, d.contenu),
    ...valeursDe(d.contenu),
    ...valeursDe(d.actuel),
  ].join(' ');
}

/** Ce que le détail affiche pour une décision (la même fenêtre que les saisies à valider). */
function versDetail(d: Decision & { saisie_le?: string | null }): SaisieAffichee {
  return {
    zone: d.zone,
    contenu: d.contenu,
    actuel: d.actuel,
    auteur: d.auteur_nom ?? d.auteur,
    // L'envoi (date et heure) et la décision (qui, quand) : deux lignes dans la fenêtre. L'envoi manque pour les anciennes décisions.
    cree_le: d.saisie_le ? `Envoyée le ${dateEtHeure(d.saisie_le)}` : undefined,
    decision: `${LIBELLE_DECISION[d.decision]} par ${d.decide_par_nom ?? d.decide_par} le ${dateEtHeure(d.decide_le)}`,
  };
}

/**
 * L'historique des saisies décidées, sur sa propre page (depuis le bouton « Historique » des saisies à valider). Un champ de recherche
 * trouve une décision par sa date, son compte, son auteur, son décideur, sa décision et toutes les données qu'elle contient.
 */
export default function HistoriqueSaisies() {
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [recherche, setRecherche] = useState('');
  /** Les saisies validées (par défaut), ou refusées : les deux boutons du haut. */
  const [filtre, setFiltre] = useState<'validee' | 'refusee'>('validee');
  /** Le cheptel (par défaut), les commandes (et les clients), ou le reste : l'historique du cheptel se sépare de celui du commercial. */
  const [categorie, setCategorie] = useState<CategorieDeZone>('cheptel');
  const [detail, setDetail] = useState<SaisieAffichee | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const connexion = await lireConnexion();
      if (!connexion) return setMessage('Connecte-toi pour voir l’historique.');
      const reponse = await appeler('attentes-historique', 'GET', {
        jeton: connexion.jeton,
        parametres: `&etablissement=${await exploitationDeLaConnexion()}`,
      });
      if (reponse.statut === 200) {
        setDecisions(reponse.json.decisions ?? []);
        setMessage(null);
      } else setMessage(reponse.json.erreur ?? 'Chargement de l’historique impossible.');
    } catch {
      setMessage('Chargement de l’historique impossible.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  // L'année active seulement (« Tout » : toutes les années). Chaque décision est indexée une fois ; la recherche garde celles qui contiennent tous les mots tapés.
  const { settings } = useAppSettings();
  const dansLAnnee = useMemo(
    () =>
      decisions.filter(
        (d) =>
          d.decision === filtre &&
          categorieDeLaZone(d.zone) === categorie &&
          (settings.toutesAnnees || d.decide_le.slice(0, 4) === String(settings.anneeActive)),
      ),
    [decisions, filtre, categorie, settings.toutesAnnees, settings.anneeActive],
  );
  const indexees = useMemo(() => dansLAnnee.map((d) => ({ d, texte: normaliser(texteDeRecherche(d)) })), [dansLAnnee]);
  const mots = normaliser(recherche).trim().split(/\s+/).filter(Boolean);
  const trouvees = indexees.filter(({ texte }) => mots.every((mot) => texte.includes(mot))).map(({ d }) => d);
  const nombre = mots.length ? trouvees.length : dansLAnnee.length;
  // Les naissances d'abord, par numéro de boucle de la mère (2 avant 10) ; puis les autres saisies, les plus récentes d'abord.
  // Les jumeaux d'un envoi se reconnaissent à l'heure de la saisie (à défaut, à celle de la décision) ; la ligne garde l'heure de la saisie.
  const lignesHistorique = regrouperSaisies(
    trouvees.map((d) => ({ ...d, cree_le: d.cree_le ?? d.decide_le, saisie_le: d.cree_le ?? null })),
  )
    .map((membres) => {
      const d = saisieDuGroupe(membres);
      return { d, mere: naissanceDeLaSaisie(d.actuel, d.contenu)?.mere };
    })
    .sort((a, b) => {
      if (a.mere && b.mere) return a.mere.localeCompare(b.mere, 'fr', { numeric: true });
      if (a.mere) return -1;
      if (b.mere) return 1;
      return b.d.decide_le.localeCompare(a.d.decide_le);
    });
  const router = useRouter();

  /** Ouvre la fiche de la mère (la chèvre de la naissance) : sa flèche de retour ramène à l'historique. */
  const ouvrirFicheMere = async (boucle: string) => {
    const id = await resolveChevreIdParBoucle(boucle);
    if (!id) {
      setMessage(`La chèvre n° ${boucle} n’est pas dans le cheptel de cet appareil.`);
      return;
    }
    noterOrigine(ROUTES.ADMINISTRATION_HISTORIQUE, ROUTES.ficheChevre(id));
    router.push(ROUTES.ficheChevre(id) as never);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} style={{ backgroundColor: colors.background }}>
      <TextInput
        value={recherche}
        onChangeText={setRecherche}
        placeholder="Date, compte, auteur, donnée…"
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={{
          backgroundColor: colors.surface,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.border,
          paddingVertical: 10,
          paddingHorizontal: 12,
          color: colors.text,
        }}
      />
      {message ? <Text style={{ color: colors.danger }}>{message}</Text> : null}
      {/* Les rubriques : le cheptel, les commandes, le reste. Chacune a son propre historique. */}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            { valeur: 'cheptel', libelle: 'Cheptel' },
            { valeur: 'commandes', libelle: 'Commandes' },
            { valeur: 'autres', libelle: 'Autres' },
          ] as const
        ).map(({ valeur, libelle }) => (
          <Pressable
            key={valeur}
            accessibilityRole="button"
            accessibilityState={{ selected: categorie === valeur }}
            onPress={() => setCategorie(valeur)}
            style={{
              paddingVertical: 6,
              paddingHorizontal: 12,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: categorie === valeur ? colors.primary : colors.border,
              backgroundColor: categorie === valeur ? colors.primary : colors.surface,
            }}
          >
            <Text style={{ fontWeight: '600', color: categorie === valeur ? colors.blanc : colors.text }}>{libelle}</Text>
          </Pressable>
        ))}
      </View>
      {/* Les deux boutons : les saisies validées, ou les refusées. */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(
          [
            { valeur: 'validee', libelle: 'Validées' },
            { valeur: 'refusee', libelle: 'Refusées' },
          ] as const
        ).map(({ valeur, libelle }) => (
          <Pressable
            key={valeur}
            accessibilityRole="button"
            accessibilityState={{ selected: filtre === valeur }}
            onPress={() => setFiltre(valeur)}
            style={{
              paddingVertical: 8,
              paddingHorizontal: 14,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: filtre === valeur ? colors.primary : colors.border,
              backgroundColor: filtre === valeur ? colors.primary : colors.surface,
            }}
          >
            <Text style={{ fontWeight: '600', color: filtre === valeur ? colors.blanc : colors.text }}>{libelle}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={commonStyles.muted}>
        {nombre} {mots.length ? (nombre > 1 ? 'résultats' : 'résultat') : nombre > 1 ? 'saisies décidées' : 'saisie décidée'}
      </Text>
      {dansLAnnee.length === 0 ? <Text style={commonStyles.muted}>Aucune saisie décidée pour cette année.</Text> : null}
      {mots.length > 0 && dansLAnnee.length > 0 && trouvees.length === 0 ? (
        <Text style={commonStyles.muted}>Aucune saisie ne correspond à cette recherche.</Text>
      ) : null}
      {/* Une ligne par saisie, comme la liste du cheptel : l'étiquette jaune porte la boucle de la mère (une naissance). Les jumeaux d'un envoi ne font qu'une ligne. */}
      <BlocListe>
        {lignesHistorique.map(({ d, mere }, i) => {
          const lignes = lignesDeNaissance(d.actuel, d.contenu);
          const sexe = lignes?.find((l) => l.libelle === 'Sexe')?.valeur;
          const date = lignes?.find((l) => l.libelle === 'Date de naissance')?.valeur;
          // La boucle de la ligne : celle de la mère (une naissance) ou celle de la chèvre dont la fiche est modifiée.
          const boucleFiche = mere ? undefined : boucleDeLaModification(d.zone, d.actuel, d.contenu);
          const boucle = mere ?? boucleFiche;
          const evenement = boucleFiche
            ? (evenementDeLaModification(d.actuel, d.contenu) ?? natureDeLaModification(d.actuel, d.contenu).join(' · '))
            : undefined;
          return (
            <View key={d.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }, i > 0 && separationBloc]}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDetail(versDetail(d))}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                {boucle ? (
                  <View style={{ backgroundColor: JAUNE_BOUCLE, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Text style={{ fontWeight: '800', color: colors.text }}>{boucle}</Text>
                  </View>
                ) : (
                  <View style={{ backgroundColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Text style={{ fontWeight: '700', color: colors.text }}>{LIBELLE_DECISION[d.decision]}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  {/* La date et l'heure d'envoi de chaque ligne, quand le serveur les donne (la validation n'est pas affichée ici, seulement dans la fenêtre). */}
                  {mere ? (
                    <>
                      <Text style={{ color: colors.textMuted }}>{`${sexe ?? ''}${date ? ` · ${date}` : ''}`}</Text>
                      {envoiDeLaSaisie(d.saisie_le) ? <Text style={commonStyles.muted}>{envoiDeLaSaisie(d.saisie_le)}</Text> : null}
                    </>
                  ) : boucleFiche ? (
                    <>
                      <Text style={{ color: colors.textMuted }}>{evenement}</Text>
                      {envoiDeLaSaisie(d.saisie_le) ? <Text style={commonStyles.muted}>{envoiDeLaSaisie(d.saisie_le)}</Text> : null}
                    </>
                  ) : (
                    <>
                      <Text style={{ color: colors.text, fontWeight: '600' }}>{libelleZone(d.zone)}</Text>
                      <Text style={commonStyles.muted}>{`saisie de ${d.auteur_nom ?? d.auteur}`}</Text>
                      {envoiDeLaSaisie(d.saisie_le) ? <Text style={commonStyles.muted}>{envoiDeLaSaisie(d.saisie_le)}</Text> : null}
                    </>
                  )}
                </View>
              </Pressable>
              {/* La fiche de la mère, à droite de la ligne. */}
              {boucle ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => ouvrirFicheMere(boucle)}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingVertical: 4, paddingHorizontal: 10 }}
                >
                  <Text style={{ color: colors.text, fontWeight: '600' }}>Fiche {boucle}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </BlocListe>
      {detail ? <DetailDeLaSaisie attente={detail} onFermer={() => setDetail(null)} /> : null}
    </ScrollView>
  );
}
