import { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '@/shared/components/Button';
import { EnteteResultats, LigneResultat } from '@/features/exploitation/components/LigneResultat';
import { SectionForm } from '@/shared/components/SectionForm';
import { ConfirmModal } from '@/shared/components/ConfirmModal';
import { DateField } from '@/shared/components/DateField';
import { FormField } from '@/shared/components/FormField';
import { Screen } from '@/shared/components/Screen';
import { SelectField } from '@/shared/components/SelectField';
import { SelectFieldEditable } from '@/shared/components/SelectFieldEditable';
import { ListeFichiers } from '@/features/fichiers/components/ListeFichiers';
import { choisirFichiers, rangerFichier, supprimerPiece } from '@/features/fichiers/services/pieces';
import type { PieceJointe } from '@/features/fichiers/types';
import { laboratoiresDeLaListe } from '@/features/exploitation/services/laboratoires';
import { listFournisseurs } from '@/features/fournisseurs/repository';
import type { Fournisseur } from '@/features/fournisseurs/types';
import {
  criteresDeLExploitation,
  GRADES_CRITERE,
  nombreSaisi,
  produitAnalyse,
  type ParametreAnalyse,
} from '@/features/analyses/services/analysesProduits';
import { useAppSettings } from '@/features/settings/context/AppSettingsContext';
import type { AnalyseProduit, GradeCritere, ProduitAnalyse, ResultatParametre } from '@/features/settings/settings';
import { TYPES_ANALYSES_ACCEPTES } from '@/shared/constants/fichiers';
import { ROUTES } from '@/shared/constants/routes';
import { useAdresseCourante } from '@/shared/hooks/useAdresseCourante';
import { commonStyles } from '@/shared/styles/commonStyles';
import { TEXTES } from '@/shared/textes';
import { generateId } from '@/shared/utils/id';
import { fabricationsDuRegistre, produitAnalyseDeLArticle } from '@/features/analyses/services/registreAnalyses';
import { libelleArticle } from '@/features/stock/services/stock';
import { lireArchiveStock } from '@/features/stock/repository';
import type { ArchiveStock } from '@/features/stock/types';
import { estDateISO, formatDateShortFR, todayISO } from '@/shared/utils/dates';
import { retournerALaPageDAvant } from '@/shared/navigation/retourAvant';

const T = TEXTES.analysesProduits;

/** Ce qu'on saisit pour un paramètre : « absence », « presence » ou un nombre en texte ; vide : non analysé. */
type Saisie = Record<string, string>;

/** Le résultat d'un paramètre d'après ce qui est saisi. */
function resultatDe(parametre: ParametreAnalyse, texte: string | undefined): ResultatParametre | undefined {
  if (!texte) return undefined;
  if (parametre.type === 'absence') return texte === 'absence' || texte === 'presence' ? texte : undefined;
  return nombreSaisi(texte);
}

/**
 * Une analyse d'un produit fini (fromage ou charcuterie) : la date, le laboratoire, le produit et son lot, le résultat de chaque paramètre avec son
 * jugement tout de suite, et le rapport du laboratoire en pièce jointe. Une analyse déjà enregistrée s'ouvre par son identifiant (`?id=`).
 */
export default function NouvelleAnalyseProduit() {
  const router = useRouter();
  const retour = useAdresseCourante();
  const { produit: demande, id, fabrication: fabricationDemandee } = useLocalSearchParams<{
    produit?: string;
    id?: string;
    fabrication?: string;
  }>();
  const { settings, patchSettings } = useAppSettings();
  const infos = settings.exploitation;
  const existante = id ? infos?.analysesProduits?.find((a) => a.id === id) : undefined;
  const produit: ProduitAnalyse = existante?.produit ?? produitAnalyse(demande);
  // Les germes à analyser pour ce produit : ceux qu'on a choisis dans la roue du registre (à défaut, les germes communs).
  const criteres = criteresDeLExploitation(produit, infos);

  const [date, setDate] = useState(todayISO());
  const [laboratoireId, setLaboratoireId] = useState('');
  const [numeroRapport, setNumeroRapport] = useState('');
  const [echantillon, setEchantillon] = useState('');
  const [lot, setLot] = useState('');
  /** La fabrication analysée (le registre en rassemble les analyses) et celles qu'on peut choisir. */
  const [fabricationId, setFabricationId] = useState('');
  const [archive, setArchive] = useState<ArchiveStock | null>(null);
  const [saisie, setSaisie] = useState<Saisie>({});
  /** Le grade A, B ou C de chaque critère noté (comme pour le lait) : saisi à côté de son résultat. */
  const [grades, setGrades] = useState<Partial<Record<string, GradeCritere>>>({});
  const [notes, setNotes] = useState('');
  const [fichiers, setFichiers] = useState<PieceJointe[]>([]);
  /** Les fichiers retirés : leur copie n'est effacée de l'appareil qu'à l'enregistrement. */
  const [retires, setRetires] = useState<PieceJointe[]>([]);
  const [laboratoires, setLaboratoires] = useState<Fournisseur[]>([]);
  const [suppressionOuverte, setSuppressionOuverte] = useState(false);
  const [charge, setCharge] = useState(false);

  useFocusEffect(
    useCallback(() => {
      listFournisseurs().then((f) => setLaboratoires(laboratoiresDeLaListe(f)));
      lireArchiveStock()
        .then(setArchive)
        .catch(() => undefined);
    }, []),
  );

  // Les valeurs d'une analyse déjà enregistrée, une fois les réglages lus.
  useEffect(() => {
    if (existante && !charge) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDate(existante.date);
      setLaboratoireId(existante.laboratoireId ?? '');
      setNumeroRapport(existante.numeroRapport ?? '');
      setEchantillon(existante.echantillon ?? '');
      setLot(existante.lot ?? '');
      setFabricationId(existante.fabricationId ?? '');
      setNotes(existante.notes ?? '');
      setFichiers(existante.fichiers ?? []);
      setSaisie(Object.fromEntries(Object.entries(existante.resultats).map(([cle, v]) => [cle, String(v).replace('.', ',')])));
      setGrades(existante.grades ?? {});
      setCharge(true);
    }
  }, [existante, charge]);

  const majSaisie = (cle: string, valeur: string) => setSaisie((s) => ({ ...s, [cle]: valeur }));

  const fabrications = archive ? fabricationsDuRegistre(archive, infos?.analysesProduits, produit) : [];
  /**
   * Les produits de la catégorie : les articles fabriqués (lots) et les recettes de ce produit, par nom. Un produit déjà enregistré sans être dans
   * la liste reste proposé, pour qu'il ne se perde pas à la modification.
   */
  const produitsProposes = (() => {
    if (!archive) return [] as string[];
    const noms = new Set<string>();
    for (const lot of archive.lots ?? []) {
      if (produitAnalyseDeLArticle(lot.article) === produit) noms.add(libelleArticle(lot.article, archive));
    }
    for (const recette of archive.recettes ?? []) {
      if (recette.produit === produit) noms.add(recette.article ? libelleArticle(recette.article, archive) : recette.nom);
    }
    if (echantillon && !noms.has(echantillon)) noms.add(echantillon);
    return [...noms].sort((a, b) => a.localeCompare(b, 'fr'));
  })();
  /** Choisir une fabrication reprend son produit et ses numéros de lot, tant qu'on ne les a pas saisis. */
  const choisirFabrication = (cle: string) => {
    setFabricationId(cle);
    const f = fabrications.find((x) => x.id === cle);
    if (!f) return;
    setEchantillon((actuel) => actuel || f.libelle);
    setLot((actuel) => actuel || f.numeros);
  };
  // Le registre ouvre une nouvelle analyse déjà rattachée à sa fabrication.
  useEffect(() => {
    if (!existante && fabricationDemandee && fabrications.some((f) => f.id === fabricationDemandee) && !fabricationId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      choisirFabrication(fabricationDemandee);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archive, fabricationDemandee]);

  const ajouterFichiers = async () => {
    try {
      const nouveaux: PieceJointe[] = [];
      for (const choisi of await choisirFichiers(TYPES_ANALYSES_ACCEPTES, true)) nouveaux.push(await rangerFichier(choisi));
      setFichiers((actuels) => [...actuels, ...nouveaux]);
    } catch (e: unknown) {
      Alert.alert(e instanceof Error ? e.message : TEXTES.fichiers.erreurAjout);
    }
  };
  const retirerFichier = (piece: PieceJointe) => {
    setFichiers((actuels) => actuels.filter((f) => f.id !== piece.id));
    setRetires((actuels) => [...actuels, piece]);
  };

  const enregistrer = async () => {
    if (!estDateISO(date)) return Alert.alert(TEXTES.commun.dateField.invalide);
    const resultats: Record<string, ResultatParametre> = {};
    for (const p of criteres) {
      const r = resultatDe(p, saisie[p.id]);
      if (r !== undefined) resultats[p.id] = r;
    }
    // Seuls les grades des critères notés, et seulement ceux qui sont saisis, sont gardés.
    const lettres: Partial<Record<string, GradeCritere>> = {};
    for (const p of criteres) {
      const g = grades[p.id];
      if (p.grade && g) lettres[p.id] = g;
    }
    const analyse: AnalyseProduit = {
      id: existante?.id ?? generateId(),
      produit,
      date,
      laboratoireId: laboratoireId || undefined,
      numeroRapport: numeroRapport.trim() || undefined,
      echantillon: echantillon.trim() || undefined,
      lot: lot.trim() || undefined,
      fabricationId: fabricationId || undefined,
      resultats,
      grades: Object.keys(lettres).length > 0 ? lettres : undefined,
      fichiers: fichiers.length > 0 ? fichiers : undefined,
      notes: notes.trim() || undefined,
    };
    const autres = (infos?.analysesProduits ?? []).filter((a) => a.id !== analyse.id);
    await patchSettings({ exploitation: { ...infos, analysesProduits: [...autres, analyse] } });
    for (const piece of retires) await supprimerPiece(piece);
    retournerALaPageDAvant(router);
  };

  const supprimer = async () => {
    if (!existante) return;
    const autres = (infos?.analysesProduits ?? []).filter((a) => a.id !== existante.id);
    await patchSettings({ exploitation: { ...infos, analysesProduits: autres.length > 0 ? autres : undefined } });
    for (const piece of [...fichiers, ...retires]) await supprimerPiece(piece);
    setSuppressionOuverte(false);
    retournerALaPageDAvant(router);
  };

  return (
    <Screen>
      <DateField label={T.champs.date} required value={date} onChange={setDate} />
      <SelectFieldEditable
        label={T.champs.laboratoire}
        placeholder={T.champs.laboratoireChoisir}
        aide={T.champs.laboratoireAide}
        value={laboratoireId}
        onChange={setLaboratoireId}
        options={[{ value: '', label: T.champs.laboratoireAucun }, ...laboratoires.map((f) => ({ value: f.id, label: f.nomEntreprise }))]}
        onEdit={() => router.push(ROUTES.fournisseursDepuis(retour) as never)}
      />
      {fabrications.length > 0 ? (
        <SelectField<string>
          label={T.champs.fabrication}
          value={fabricationId}
          onChange={choisirFabrication}
          options={[
            { value: '', label: T.champs.fabricationAucune },
            ...fabrications.map((f) => ({ value: f.id, label: `${f.libelle} · ${formatDateShortFR(f.date)} · ${f.numeros}` })),
          ]}
        />
      ) : null}
      {/* Le produit se choisit dans la liste de sa catégorie (les articles fabriqués et les recettes de ce produit). */}
      <SelectField<string>
        label={T.champs.echantillon}
        value={echantillon}
        onChange={setEchantillon}
        options={[
          { value: '', label: T.champs.echantillonAucun },
          ...produitsProposes.map((nom) => ({ value: nom, label: nom })),
        ]}
      />
      {produitsProposes.length === 0 ? <Text style={commonStyles.note}>{T.champs.echantillonVide}</Text> : null}
      <FormField label={T.champs.lot} value={lot} onChangeText={setLot} placeholder={T.champs.lotExemple} />
      <FormField label={T.champs.rapport} value={numeroRapport} onChangeText={setNumeroRapport} />

      <Text style={commonStyles.note}>{T.reperes[produit]}</Text>
      {/* Comme le tableau du lait : pour chaque critère, son nom, sa valeur et, s'il est noté, son grade A, B ou C dans sa colonne. */}
      <SectionForm titre={T.champs.resultats}>
        <EnteteResultats />
        {criteres.map((p) => {
          const nom = p.nom ?? T.parametres[p.id]?.nom ?? p.id;
          return (
            <LigneResultat
              key={p.id}
              nom={nom}
              precision={p.type === 'absence' ? T.parametres[p.id]?.critere || undefined : undefined}
              grade={
                p.grade ? (
                  <SelectField<string>
                    label={T.criteres.gradeLibelle}
                    libelleCache
                    value={grades[p.id] ?? ''}
                    onChange={(v) => setGrades((g) => ({ ...g, [p.id]: (v || undefined) as GradeCritere | undefined }))}
                    placeholder={T.valeurVide}
                    options={[
                      { value: '', label: T.criteres.gradeAucun, shortLabel: T.valeurVide },
                      ...GRADES_CRITERE.map((g) => ({ value: g, label: g })),
                    ]}
                  />
                ) : undefined
              }
            >
              {p.type === 'absence' ? (
                <SelectField<string>
                  label={nom}
                  libelleCache
                  value={saisie[p.id] ?? ''}
                  onChange={(v) => majSaisie(p.id, v)}
                  placeholder={T.valeurVide}
                  options={[
                    { value: '', label: T.nonAnalyse, shortLabel: T.valeurVide },
                    { value: 'absence', label: T.absence },
                    { value: 'presence', label: T.presence },
                  ]}
                />
              ) : (
                <FormField
                  value={saisie[p.id] ?? ''}
                  onChangeText={(v) => /^\d*[.,]?\d*$/.test(v) && majSaisie(p.id, v)}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
              )}
            </LigneResultat>
          );
        })}
      </SectionForm>

      <FormField label={T.champs.notes} value={notes} onChangeText={setNotes} multiline style={commonStyles.textarea} />
      <ListeFichiers
        titre={T.champs.fichiers}
        libelleAjout={TEXTES.fichiers.ajouter}
        aide={T.aideFichiers}
        pieces={fichiers}
        onAjouter={ajouterFichiers}
        onRetirer={retirerFichier}
      />

      <View style={commonStyles.gap10}>
        <Button label={T.enregistrer} onPress={enregistrer} />
        {existante ? <Button variant="danger" label={T.supprimer} onPress={() => setSuppressionOuverte(true)} /> : null}
      </View>
      <ConfirmModal
        visible={suppressionOuverte}
        title={T.supprimerQuestion}
        message={T.supprimerMessage}
        confirmLabel={TEXTES.commun.general.supprimer}
        onCancel={() => setSuppressionOuverte(false)}
        onConfirm={supprimer}
      />
    </Screen>
  );
}
