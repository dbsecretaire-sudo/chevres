import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SelectFieldEditable } from '@/shared/components/SelectFieldEditable';
import { useAdresseCourante } from '@/shared/hooks/useAdresseCourante';
import { lireArchiveStock } from '@/features/stock/repository';
import {
  ajouterArticle,
  articlesDeFournitures,
  articlesDuGenre,
  rubriquesDeFournitures,
  type ArticleAffiche,
} from '@/features/stock/services/stock';
import { NomModal } from '@/features/dossiers/components/NomModal';
import { GENRE_ARTICLE } from '@/shared/constants/stock';
import type { ArchiveStock, GenreArticle } from '@/features/stock/types';
import { SECTIONS } from '@/features/stock/utils/categories';
import { ROUTES } from '@/shared/constants/routes';
import { TEXTES } from '@/shared/textes';

const T = TEXTES.comptabilite.lignesProductionEditor;

/** Le début de la valeur de l'option « Nouvel article » d'une rubrique : la suite est le rang de la rubrique. */
const PREFIXE_AJOUT = 'ajout:';

/** Le titre de la catégorie d'un genre d'article (Emballages, Entretien…), sans le « Achat — » du titre de la liste. */
const groupeDuGenre = (genre: string): string | undefined =>
  SECTIONS.find((s) => s.genre === genre)?.titre.replace(/^(Achat|Ventes) — /, '');

/** La catégorie du stock d'une fourniture : le titre de sa liste (Emballages, Entretien…), ou le nom de la liste ajoutée qui la contient. */
function groupeDeLArticle(cle: string, archive: ArchiveStock): string | undefined {
  const [genre, id] = cle.split(':');
  if (genre === GENRE_ARTICLE.PERSONNALISE) {
    const listeId = archive.articles.find((a) => a.id === id)?.listeId;
    return (archive.listes ?? []).find((l) => l.id === listeId)?.nom;
  }
  return groupeDuGenre(genre);
}

interface Props {
  /** L'article choisi (sa clé du stock), ou vide : l'achat n'entre pas au stock. */
  value: string;
  onChange: (article: string) => void;
  libelle: string;
  libelleCache?: boolean;
  /** Seules les boucles d'identification sont proposées (les factures de la chambre d'agriculture). */
  seulementBoucles?: boolean;
}

/**
 * Le choix d'une fourniture dans l'inventaire (par catégorie, avec recherche). « Nouvel article » d'une rubrique demande son nom, puis
 * l'article est choisi tout de suite : on ne quitte pas la facture.
 */
export function ChampFourniture({ value, onChange, libelle, libelleCache, seulementBoucles }: Props) {
  const router = useRouter();
  const retour = useAdresseCourante();
  const [articles, setArticles] = useState<(ArticleAffiche & { groupe?: string })[]>([]);
  /** Les rubriques de fournitures (même vides) : chacune propose « Nouvel article ». */
  const [rubriques, setRubriques] = useState<{ genre: GenreArticle; listeId?: string; groupe: string }[]>([]);
  /** La rubrique où l'on ajoute un article. */
  const [ajout, setAjout] = useState<{ rubrique: number } | null>(null);

  // La liste est relue à chaque retour sur l'écran : ce qu'on vient d'ajouter à l'inventaire y apparaît.
  const charger = useCallback(async () => {
    const archive = await lireArchiveStock();
    setArticles(
      (seulementBoucles ? articlesDuGenre(GENRE_ARTICLE.BOUCLE, archive) : articlesDeFournitures(archive)).map((a) => ({
        ...a,
        groupe: groupeDeLArticle(a.cle, archive),
      })),
    );
    setRubriques(
      seulementBoucles
        ? []
        : rubriquesDeFournitures(archive).flatMap((r) => {
            const groupe = r.listeId
              ? (archive.listes ?? []).find((l) => l.id === r.listeId)?.nom
              : groupeDuGenre(r.genre);
            return groupe ? [{ ...r, groupe }] : [];
          }),
    );
  }, [seulementBoucles]);
  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger]),
  );

  const ajouter = async (nom: string) => {
    const rubrique = ajout ? rubriques[ajout.rubrique] : undefined;
    setAjout(null);
    if (!rubrique) return;
    const cle = await ajouterArticle(rubrique.genre, nom, undefined, rubrique.listeId);
    await charger();
    onChange(cle);
  };

  return (
    <>
      <SelectFieldEditable<string>
        label={libelle}
        libelleCache={libelleCache}
        searchable
        // D'abord les catégories du stock (emballages, entretien, équipement, matériel…), puis les articles de celle qu'on ouvre.
        parCategories
        placeholder={T.choixFourniture}
        value={value}
        onChange={(valeur) => {
          // « Nouvel article » d'une rubrique : on demande son nom, puis il est choisi.
          if (valeur.startsWith(PREFIXE_AJOUT)) {
            setAjout({ rubrique: Number(valeur.slice(PREFIXE_AJOUT.length)) });
            return;
          }
          onChange(valeur);
        }}
        options={[
          { value: '', label: T.horsStock },
          ...articles.map((a) => ({ value: a.cle, label: a.libelle, groupe: a.groupe })),
          ...rubriques.map((r, i) => ({ value: `${PREFIXE_AJOUT}${i}`, label: T.nouvelArticle, groupe: r.groupe })),
        ]}
        onEdit={() => router.push(ROUTES.stockDepuis(retour))}
      />
      <NomModal
        visible={!!ajout}
        titre={ajout && rubriques[ajout.rubrique] ? T.nouvelArticleDans(rubriques[ajout.rubrique].groupe) : ''}
        placeholder={T.nomDuNouvelArticle}
        onValider={ajouter}
        onAnnuler={() => setAjout(null)}
      />
    </>
  );
}
