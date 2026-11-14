import { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GroupeAccueil } from '@/features/accueil/components/GroupeAccueil';
import { AncreVisite } from '@/shared/components/AncreVisite';
import { BlocLignes } from '@/shared/components/BlocListe';
import { ListRow } from '@/shared/components/ListRow';
import { TuileMaquette } from '@/shared/components/TuileMaquette';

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
}

/**
 * Les titres d'une page, une tuile par titre, deux par ligne. Un appui sur un titre déroule, dessous, la liste de ses composants ; un seul
 * titre reste déroulé à la fois.
 */
export function TuilesDeGroupes({ groupes }: { groupes: GroupeDeTuilesDonnees[] }) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  const deroule = groupes.find((g) => g.titre === ouvert);
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {groupes.map((groupe) => (
          <TuileMaquette
            key={groupe.titre}
            variante="avance"
            principale={ouvert === groupe.titre}
            libelle={groupe.titre}
            detail={`${groupe.tuiles.length} ${groupe.tuiles.length > 1 ? 'pages' : 'page'}`}
            icone={(couleur) => <Ionicons name={groupe.icone} size={32} color={couleur} />}
            onPress={() => setOuvert(ouvert === groupe.titre ? null : groupe.titre)}
          />
        ))}
      </View>
      {deroule ? (
        <GroupeAccueil titre={deroule.titre}>
          <BlocLignes>
            {deroule.tuiles.map((t) => (
              <AncreVisite key={t.cle} id={t.ancre ?? t.cle}>
                <ListRow title={t.titre} subtitle={t.aide} icone={t.icone} onPress={t.onPress} />
              </AncreVisite>
            ))}
          </BlocLignes>
        </GroupeAccueil>
      ) : null}
    </View>
  );
}
