import { fondDeFenetre } from '@/shared/styles/fondDeFenetre';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { Button } from '@/shared/components/Button';
import { FormField } from '@/shared/components/FormField';
import { SelectField } from '@/shared/components/SelectField';
import { UNITES_STOCK } from '@/features/stock/services/unites';
import { parseDecimal } from '@/shared/utils/nombres';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';

interface Props {
  /** L'article dont on change le stock ; la fenêtre est fermée quand il est absent. */
  article: { cle: string; libelle: string } | null;
  /** Demande aussi les litres de lait utilisés quand on ajoute des fromages fabriqués. */
  avecLitres?: boolean;
  /** Le nom du champ des litres quand il diffère (brocciu : le lait versé dans le lactosérum). */
  libelleLitres?: string;
  /** Les litres de lait qu'il faut pour un fromage (indiqués dans l'inventaire) : le lait utilisé s'en déduit, le champ n'est plus demandé. */
  litresParFromage?: number;
  /** Le stock se consomme (aliment, emballage, entretien) : un bouton le remet à zéro, et un retrait est une consommation. */
  consommable?: boolean;
  /** Ce qu'il reste de l'article (pour le remettre à zéro). */
  niveau?: number;
  /** L'unité de la quantité (kg pour un aliment), rappelée dans le libellé du champ. */
  unite?: string;
  /** Un article qui se compte (consommable) : son unité se choisit ici, à côté de la quantité. */
  avecUnite?: boolean;
  /**
   * Reçoit la variation (positive pour un ajout, négative pour un retrait, zéro quand on ne change que l'unité), les litres de lait éventuels, et l'unité
   * choisie (avec `avecUnite`).
   */
  onValider: (cle: string, delta: number, litres?: number, unite?: string) => void;
  /** Quand il est donné, un bouton permet de supprimer l'article (un article ajouté par l'utilisateur). */
  onSupprimer?: () => void;
  onFermer: () => void;
}

const T = TEXTES.stock.modal;

/** Un clavier qui propose le signe « − » : la quantité se saisit avec son signe (+1 pour un ajout, −1 pour un retrait). */
const CLAVIER_QUANTITE = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric';

/** Petite fenêtre pour ajouter ou retirer des unités d'un article du stock (fabriqué, acheté, cassé…). */
export function MouvementStockModal({
  article,
  avecLitres,
  libelleLitres,
  litresParFromage,
  unite,
  avecUnite,
  consommable,
  niveau,
  onValider,
  onSupprimer,
  onFermer,
}: Props) {
  const [quantite, setQuantite] = useState('');
  const [litres, setLitres] = useState('');
  const [uniteSaisie, setUniteSaisie] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    // Chaque ouverture repart sans quantité, avec l'unité de l'article.
    if (article) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuantite('');
      setLitres('');
      setUniteSaisie(unite ?? '');
      setErreur(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article]);

  /** La quantité saisie avec son signe : positive pour un ajout, négative pour un retrait (le « − » typographique est accepté). */
  const nombre = Math.round(parseDecimal(quantite.replace('−', '-')));

  const valider = () => {
    if (!article) return;
    // Une unité changée sans quantité : on ne fait que la noter (aucun mouvement).
    const uniteChoisie = avecUnite ? uniteSaisie || undefined : undefined;
    const uniteChangee = avecUnite && uniteChoisie !== (unite || undefined);
    // L'unité d'un consommable ou d'une immobilisation est obligatoire : sans elle, la quantité serait nue.
    if (avecUnite && !uniteChoisie) return setErreur(T.uniteRequise);
    if (nombre === 0 && !uniteChangee) return setErreur(T.quantiteInvalide);
    const litresUtilises = litresParFromage
      ? Math.round(nombre * litresParFromage * 100) / 100
      : litres.trim()
        ? parseDecimal(litres)
        : undefined;
    // Des fromages ajoutés : le lait utilisé est une entrée de l'inventaire, il est requis.
    if (avecLitres && nombre > 0 && !(litresUtilises && litresUtilises > 0)) return setErreur(T.litresRequis);
    onValider(
      article.cle,
      nombre,
      nombre > 0 && litresUtilises && litresUtilises > 0 ? litresUtilises : undefined,
      uniteChoisie,
    );
  };

  const champQuantite = (
    <FormField
      label={avecUnite ? T.quantite : unite ? `${T.quantite} (${unite})` : T.quantite}
      required
      value={quantite}
      onChangeText={(texte) => {
        setQuantite(texte);
        setErreur(null);
      }}
      keyboardType={CLAVIER_QUANTITE}
      placeholder="0"
    />
  );

  return (
    <Modal visible={!!article} transparent animationType="fade" onRequestClose={onFermer}>
      <Pressable style={fondDeFenetre()} onPress={onFermer}>
        <Pressable style={commonStyles.modalSheet} onPress={(e) => e.stopPropagation()}>
          <Text style={commonStyles.subheading}>{T.titre(article?.libelle ?? '')}</Text>
          {avecUnite ? (
            <View style={commonStyles.row}>
              <View style={commonStyles.flex1}>{champQuantite}</View>
              <View style={commonStyles.flex1}>
                <SelectField<string>
                  label={T.unite}
                  required
                  value={uniteSaisie}
                  onChange={setUniteSaisie}
                  options={UNITES_STOCK.map((u) => ({ value: u.cle, label: u.libelle }))}
                />
              </View>
            </View>
          ) : (
            champQuantite
          )}
          <Text style={commonStyles.note}>{consommable ? T.aideConsommable : T.aide}</Text>
          {consommable && article && niveau && niveau > 0 ? (
            <Button
              variant="secondary"
              label={T.toutConsomme}
              onPress={() => onValider(article.cle, -niveau)}
            />
          ) : null}
          {avecLitres && litresParFromage && nombre > 0 ? (
            <Text style={commonStyles.note}>
              {T.laitUtilise(
                nombre,
                String(litresParFromage).replace('.', ','),
                String(Math.round(nombre * litresParFromage * 100) / 100).replace('.', ','),
              )}
            </Text>
          ) : null}
          {avecLitres && !litresParFromage && nombre >= 0 ? (
            <FormField
              label={libelleLitres ?? T.litres}
              required={nombre > 0}
              value={litres}
              onChangeText={setLitres}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          ) : null}
          {erreur ? <Text style={commonStyles.required}>{erreur}</Text> : null}
          <View style={commonStyles.row}>
            <Button
              style={commonStyles.flex1}
              variant="secondary"
              label={TEXTES.commun.general.annuler}
              onPress={onFermer}
            />
            <Button style={commonStyles.flex1} label={TEXTES.commun.general.enregistrer} onPress={valider} />
          </View>
          {onSupprimer ? <Button variant="danger" label={T.supprimer} onPress={onSupprimer} /> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
