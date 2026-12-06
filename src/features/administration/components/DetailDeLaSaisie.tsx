import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import {
  categorieDeLaZone,
  detaillerSaisie,
  libelleZone,
  natureDeLaModification,
  resumerSaisie,
  titreDeLaSaisie,
  type ChampDetail,
} from '@/features/administration/services/resumeSaisie';
import { colors } from '@/shared/theme/colors';
import { commonStyles } from '@/shared/styles/commonStyles';

/** Une saisie à détailler : sa zone, la fiche avant et après, son auteur, sa date d'envoi, et sa décision s'il y en a une. */
export interface SaisieAffichee {
  zone: string;
  contenu: unknown;
  actuel: unknown;
  auteur: string;
  /** La date et l'heure d'envoi (« Envoyée le … ») : absente quand elle n'est pas connue. */
  cree_le?: string;
  /** La décision (« Validée par … le … »), pour l'historique. */
  decision?: string;
}

/** Une ligne du détail : « avant → après » pour un champ modifié, la seule valeur pour un ajout ou une suppression. */
function texteChamp(champ: ChampDetail): string {
  if (champ.apres === undefined) return champ.avant ?? '—';
  if (champ.avant === undefined) return champ.apres;
  return `${champ.avant} → ${champ.apres}`;
}

/** Les blocs d'une saisie (sa fiche nouvelle, ses modifications…), avec « Nouvelle fiche » remplacé par le titre donné. */
function blocsDe(saisie: SaisieAffichee, titreNouvelleFiche?: string) {
  return detaillerSaisie(saisie.actuel, saisie.contenu, saisie.zone).map((bloc) =>
    titreNouvelleFiche && bloc.titre === 'Nouvelle fiche' ? { ...bloc, titre: titreNouvelleFiche } : bloc,
  );
}

/** Une ligne par animal : « Boucle 12 : Statut : Vivante → Vendue · Date du statut : — → 10/01/2027 ». */
function ligneDeLAnimal(saisie: SaisieAffichee): string {
  const nature = natureDeLaModification(saisie.actuel, saisie.contenu);
  const detail = (nature.length > 0 ? nature : resumerSaisie(saisie.zone, saisie.actuel, saisie.contenu)).join(' · ');
  return `${titreDeLaSaisie(saisie.zone, saisie.actuel, saisie.contenu)} : ${detail}`;
}

/**
 * Toutes les informations d'une saisie d'utilisateur, dans une fenêtre : chaque élément, avec ce qui change. Une commande finalisée
 * (`autres` : ses autres saisies, ventes, animaux, stock) les détaille toutes, une pastille par zone. Les animaux d'une même zone
 * (le cheptel) tiennent en une ligne chacun, pour ne pas dérouler une fiche par animal.
 */
export function DetailDeLaSaisie({
  attente,
  onFermer,
  avertissements = [],
  titreNouvelleFiche,
  autres = [],
}: {
  attente: SaisieAffichee;
  onFermer: () => void;
  /** Le titre d'une fiche seule qui n'existait pas encore (« Nouvelle fiche » par défaut) : « Naissance enregistrée » depuis le détail d'une naissance. */
  titreNouvelleFiche?: string;
  /** Les alertes de la saisie (une mère qui a déjà mis bas récemment), en orange sous son auteur. */
  avertissements?: string[];
  /** Les autres saisies d'un même envoi (une commande finalisée) : détaillées à la suite, regroupées par zone. */
  autres?: SaisieAffichee[];
}) {
  const groupe = autres.length > 0;
  const toutes = [attente, ...autres];
  /** Les zones d'une commande finalisée, une pastille chacune, dans l'ordre d'arrivée. */
  const zones = [...new Set(toutes.map((saisie) => saisie.zone))];
  /** L'index de la zone dont on lit le détail. */
  const [choisie, setChoisie] = useState(0);
  const zoneChoisie = zones[choisie] ?? zones[0];
  const saisiesDeLaZone = toutes.filter((saisie) => saisie.zone === zoneChoisie);
  const cheptelCompact = groupe && categorieDeLaZone(zoneChoisie) === 'cheptel';
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 16 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 16, maxHeight: '85%', gap: 10 }}>
          <Text style={{ fontWeight: '800', fontSize: 16, color: colors.text }}>{groupe ? 'Commande finalisée' : libelleZone(attente.zone)}</Text>
          <Text style={commonStyles.muted}>{[attente.auteur, attente.cree_le].filter(Boolean).join(' · ')}</Text>
          {attente.decision ? <Text style={commonStyles.muted}>{attente.decision}</Text> : null}
          {avertissements.map((alerte) => (
            <Text key={alerte} style={{ color: colors.warning, fontWeight: '600' }}>
              {alerte}
            </Text>
          ))}
          {groupe ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {zones.map((zone, i) => {
                  const actif = i === choisie;
                  return (
                    <Pressable
                      key={zone}
                      accessibilityRole="button"
                      onPress={() => setChoisie(i)}
                      style={{
                        paddingVertical: 6,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: colors.primary,
                        backgroundColor: actif ? colors.primary : colors.surface,
                      }}
                    >
                      <Text style={{ color: actif ? colors.blanc : colors.primary, fontWeight: '700' }}>{libelleZone(zone)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          ) : null}
          <ScrollView>
            {cheptelCompact ? (
              <View style={{ gap: 6 }}>
                {saisiesDeLaZone.map((saisie, k) => (
                  <Text key={k} style={{ color: colors.text }}>
                    {ligneDeLAnimal(saisie)}
                  </Text>
                ))}
              </View>
            ) : (
              <View style={{ gap: 16 }}>
                {(groupe ? saisiesDeLaZone : toutes).map((saisie, s) => (
                  <View key={`${s}-${saisie.zone}`} style={{ gap: 12 }}>
                    {blocsDe(saisie, titreNouvelleFiche).map((bloc, i) => (
                      <View key={`${i}-${bloc.titre}`} style={{ gap: 4 }}>
                        <Text style={{ fontWeight: '700', color: colors.text }}>{bloc.titre}</Text>
                        {bloc.champs.map((champ) => (
                          <Text key={champ.nom} style={{ color: colors.text }}>
                            {champ.nom} : {texteChamp(champ)}
                          </Text>
                        ))}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            onPress={onFermer}
            style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.primary, alignSelf: 'flex-end' }}
          >
            <Text style={{ color: colors.blanc, fontWeight: '700' }}>Fermer</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
