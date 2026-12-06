import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useEtablissement } from '@/features/etablissements/context/EtablissementContext';
import { useNiveauxStock } from '@/features/stock/hooks/useNiveauxStock';
import { lireArchiveStock } from '@/features/stock/repository';
import {
  articlesDeLActivite,
  articlesDuGenre,
  estDansActiviteAnnexe,
  type ArticleAffiche,
} from '@/features/stock/services/stock';
import { SECTIONS } from '@/features/stock/utils/categories';
import { ONGLET_OEUFS, ONGLETS, TITRE_ACTIVITE_ANNEXE, ongletVisible } from '@/features/stock/utils/ongletsStock';
import type { ArchiveStock } from '@/features/stock/types';
import { COMPTE_PAR_SECTION_INVENTAIRE } from '@/shared/constants/planComptable';
import { ROUTES } from '@/shared/constants/routes';
import { ACTIVITES_ANNEXES, LABEL_ACTIVITE_ANNEXE } from '@/shared/constants/stock';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.stock;

/**
 * La page qui sert uniquement à choisir une catégorie du stock, sur le téléphone : les catégories de l'espèce active, avec leur compte, leur nombre
 * d'articles et ceux qui sont en stock. Un appui ouvre la catégorie sur sa propre page. Les articles rangés dans une activité annexe ne comptent plus
 * dans leur catégorie : une catégorie dont tous les articles y sont passés disparaît d'ici, et chaque activité annexe utilisée a sa ligne dans
 * « Activité annexe ».
 */
export function ChoixCategorieStock() {
  const router = useRouter();
  const { espece } = useEtablissement();
  const [archive, setArchive] = useState<ArchiveStock | null>(null);
  // Le même stock que la fiche de commande (voir la page d'une catégorie) : le nombre d'articles en stock s'y lit.
  const niveaux = useNiveauxStock();

  const charger = useCallback(() => {
    lireArchiveStock()
      .then(setArchive)
      .catch(() => undefined);
  }, []);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );

  const visibles = useMemo(() => ONGLETS.filter((o) => ongletVisible(o.cle, espece)), [espece]);

  // Les catégories, avec leurs articles hors activité annexe. Une catégorie dont tous les articles sont rangés en activité annexe disparaît d'ici.
  const categories = useMemo(() => {
    if (!archive) return [];
    return visibles
      .map((o) => {
        // Les œufs n'ont pas d'article : seulement leur prix.
        const tous = o.cle === ONGLET_OEUFS ? [] : articlesDuGenre(o.cle, archive, espece);
        const restants = tous.filter((a) => !estDansActiviteAnnexe(archive, a.cle));
        return { onglet: o, articles: restants, tousAnnexes: tous.length > 0 && restants.length === 0 };
      })
      .filter((c) => !c.tousAnnexes);
  }, [archive, visibles, espece]);

  // Une ligne par activité annexe où un article est rangé : elle apparaît dès qu'un article y entre.
  const activitesUtilisees = useMemo(
    () =>
      archive
        ? Object.values(ACTIVITES_ANNEXES)
            .map((v) => ({ v, articles: articlesDeLActivite(archive, v) }))
            .filter((x) => x.articles.length > 0)
        : [],
    [archive],
  );

  if (!archive) return null;

  /** Une ligne de catégorie : son nom, son compte et le nombre de ses articles en stock. */
  const ligne = (o: (typeof ONGLETS)[number], articles: ArticleAffiche[], i: number) => {
    const section = SECTIONS.find((s) => s.genre === o.cle);
    const numero = section ? COMPTE_PAR_SECTION_INVENTAIRE[section.section].numero : undefined;
    const enStock = articles.filter((a) => (niveaux.get(a.cle) ?? 0) > 0).length;
    const resume =
      o.cle === ONGLET_OEUFS
        ? T.oeufs.prixDeLOeuf
        : `${articles.length} article${articles.length > 1 ? 's' : ''} · ${enStock} en stock`;
    return (
      <Pressable
        key={o.cle}
        onPress={() => router.push(ROUTES.STOCK_CATEGORIE(o.cle))}
        accessibilityRole="button"
        style={[styles.ligne, i > 0 && styles.ligneSeparee]}
      >
        <View style={styles.texte}>
          <Text style={styles.nom}>{o.titre}</Text>
          <Text style={styles.resume}>{numero ? `${numero} · ${resume}` : resume}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>
    );
  };

  /** Une activité annexe où des articles sont rangés : le nombre de ses articles, et ceux en stock. */
  const ligneActivite = (v: string, articles: ArticleAffiche[], i: number) => {
    const enStock = articles.filter((a) => (niveaux.get(a.cle) ?? 0) > 0).length;
    return (
      <Pressable
        key={`activite-${v}`}
        onPress={() => router.push(ROUTES.STOCK_ACTIVITE_ANNEXE(v))}
        accessibilityRole="button"
        style={[styles.ligne, i > 0 && styles.ligneSeparee]}
      >
        <View style={styles.texte}>
          <Text style={styles.nom}>{LABEL_ACTIVITE_ANNEXE[v] ?? v}</Text>
          <Text style={styles.resume}>{`${articles.length} article${articles.length > 1 ? 's' : ''} · ${enStock} en stock`}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.contenu} style={styles.fond}>
      {/* Les catégories forment un seul bloc, séparées par un trait (comme les articles d'une catégorie). */}
      {categories.length > 0 ? (
        <View style={styles.bloc}>
          {categories.map(({ onglet, articles }, i) => ligne(onglet, articles, i))}
        </View>
      ) : null}
      {activitesUtilisees.length > 0 ? (
        <>
          <Text style={styles.titreSousSection}>{TITRE_ACTIVITE_ANNEXE}</Text>
          <View style={styles.bloc}>
            {activitesUtilisees.map(({ v, articles }, i) => ligneActivite(v, articles, i))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: colors.background },
  contenu: { padding: 16, gap: 12 },
  // Les catégories forment un seul bloc, séparées par un trait (comme les articles d'une catégorie).
  bloc: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  // Le titre d'une sous-section, en gris et petit, sous le bloc précédent.
  titreSousSection: { color: colors.textMuted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: 8, marginLeft: 4 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  ligneSeparee: { borderTopWidth: 1, borderTopColor: colors.border },
  texte: { flex: 1, gap: 2 },
  nom: { fontSize: 16, fontWeight: '700', color: colors.text },
  resume: { color: colors.textMuted, fontSize: 14 },
});
