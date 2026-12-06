import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { GroupeAccueil } from '@/features/accueil/components/GroupeAccueil';
import { useDispositionComptable } from '@/shared/hooks/useDispositionComptable';
import { afficheBureau } from '@/shared/utils/affichage';
import { AncreVisite } from '@/shared/components/AncreVisite';
import { BlocLignes } from '@/shared/components/BlocListe';
import { ListRow } from '@/shared/components/ListRow';
import { TuileMaquette } from '@/shared/components/TuileMaquette';
import { ecouterRetourAuxTuiles, signalerTitreOuvert } from '@/shared/navigation/retourAuxTuiles';
import { colors } from '@/shared/theme/colors';
import { TEXTES } from '@/shared/textes';

/** Un composant d'un titre : une ligne (son titre, ce qu'on y trouve, son icône) qui ouvre son écran. */
export interface TuileDeGroupe {
  cle: string;
  titre: string;
  aide?: string;
  icone: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  /** L'identifiant de l'ancre de la visite guidée (par défaut : la clé). */
  ancre?: string;
}

/** Un titre de groupe : sa tuile, et les lignes de ses composants. */
export interface GroupeDeTuilesDonnees {
  titre: string;
  icone: keyof typeof Ionicons.glyphMap;
  tuiles: TuileDeGroupe[];
  /** Des sous-titres rattachés à cette tuile : leur liste s'affiche sous la sienne, dans le même déroulé (comme Contacts sous Administratif). */
  sousGroupes?: { titre: string; tuiles: TuileDeGroupe[] }[];
}

/** Une page seule, présentée en tuile : un appui ouvre directement sa page (sans passer par une liste). */
export interface TuileDirecte {
  cle: string;
  titre: string;
  aide?: string;
  icone: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  /** La tuile principale (remplie en vert, comme la maquette) : une page à faire en premier, comme les saisies à valider. */
  principale?: boolean;
}

/**
 * Les titres d'une page, une tuile par titre, deux par ligne. Un appui sur un titre ouvre sa liste de composants seule (la grille disparaît,
 * avec une flèche pour revenir aux tuiles). Les `directes` sont des pages seules : leur tuile ouvre la page, dans la même grille.
 */
export function TuilesDeGroupes({
  groupes,
  directes = [],
  enTete,
  ouvertParDefaut,
}: {
  groupes: GroupeDeTuilesDonnees[];
  directes?: TuileDirecte[];
  /** Des tuiles posées au-dessus de la grille (la Comptabilité : les écritures). Comme la grille, elles disparaissent quand un titre est ouvert. */
  enTete?: ReactNode;
  /** Le titre ouvert à l'arrivée sur la page (le Commerce, depuis son ancienne adresse). */
  ouvertParDefaut?: string;
}) {
  const [ouvert, setOuvert] = useState<string | null>(ouvertParDefaut ?? null);
  // Un appui sur l'onglet de cette page (le bandeau du bas) referme le titre ouvert : on revient aux tuiles.
  useEffect(() => ecouterRetourAuxTuiles(() => setOuvert(null)), []);
  const adresse = usePathname();
  const comptable = useDispositionComptable();
  const deroule = groupes.find((g) => g.titre === ouvert);
  // Un titre ouvert se signale à l'en-tête : sa flèche se pose à gauche du titre, et referme le titre.
  useEffect(() => {
    if (!ouvert) return;
    signalerTitreOuvert(adresse, () => setOuvert(null));
    return () => signalerTitreOuvert(adresse, null);
  }, [adresse, ouvert]);
  // L'en-tête dessine lui-même la flèche (son bouton rond, ou celle à gauche du titre ou des onglets), sauf sur le poste de comptabilité et sous Windows.
  const flecheDansLEnTete = !comptable && !afficheBureau();
  // Un titre ouvert remplace la grille : seules ses lignes restent, avec une flèche pour revenir aux tuiles, quand l'en-tête n'en dessine pas.
  if (deroule) {
    return (
      <View style={{ gap: 16 }}>
        {flecheDansLEnTete ? null : (
          // Le même bouton rond que la flèche de l'en-tête (blanc, bordé, avec un chevron), pour que les retours se ressemblent.
          <Pressable
            onPress={() => setOuvert(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={TEXTES.commun.general.retour}
            style={{
              alignSelf: 'flex-start',
              width: 44,
              height: 44,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
        )}
        <Liste titre={deroule.titre} tuiles={deroule.tuiles} />
        {(deroule.sousGroupes ?? []).map((sousGroupe) => (
          <Liste key={sousGroupe.titre} titre={sousGroupe.titre} tuiles={sousGroupe.tuiles} />
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: 16 }}>
      {enTete}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {groupes.map((groupe) => (
          <TuileMaquette
            key={groupe.titre}
            variante="avance"
            principale={ouvert === groupe.titre}
            libelle={groupe.titre}
            detail={`${totalPages(groupe)} ${totalPages(groupe) > 1 ? 'pages' : 'page'}`}
            icone={(couleur) => <Ionicons name={groupe.icone} size={32} color={couleur} />}
            onPress={() => setOuvert(ouvert === groupe.titre ? null : groupe.titre)}
          />
        ))}
        {directes.map((page) => (
          <AncreVisite key={page.cle} id={`page:${page.cle}`} style={{ width: '48%' }}>
            <TuileMaquette
              variante="avance"
              // La tuile remplit son enveloppe (48 %), comme les tuiles de groupe : sans cela, elle ne ferait que la moitié.
              large
              principale={page.principale}
              libelle={page.titre}
              detail={page.aide}
              icone={(couleur) => <Ionicons name={page.icone} size={32} color={couleur} />}
              onPress={page.onPress}
            />
          </AncreVisite>
        ))}
      </View>
    </View>
  );
}

/** Le nombre de pages d'un groupe : ses tuiles, et celles de ses sous-titres. */
const totalPages = (groupe: GroupeDeTuilesDonnees): number =>
  groupe.tuiles.length + (groupe.sousGroupes ?? []).reduce((n, s) => n + s.tuiles.length, 0);

/** Une liste sous un titre : une ligne par page, qui ouvre son écran. */
function Liste({ titre, tuiles }: { titre: string; tuiles: TuileDeGroupe[] }) {
  return (
    <GroupeAccueil titre={titre}>
      <BlocLignes>
        {tuiles.map((t) => (
          <AncreVisite key={t.cle} id={t.ancre ?? t.cle}>
            <ListRow title={t.titre} subtitle={t.aide} icone={t.icone} onPress={t.onPress} />
          </AncreVisite>
        ))}
      </BlocLignes>
    </GroupeAccueil>
  );
}
