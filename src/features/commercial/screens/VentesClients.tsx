import { useCallback, useMemo, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { categoriesDuLien, deCesCategories, PARAMETRE_CATEGORIES } from '@/features/commercial/services/categoriesDuLien';
import { BlocLignes } from '@/shared/components/BlocListe';
import { ColonnesVerticales } from '@/shared/components/ColonnesVerticales';
import { EmptyState } from '@/shared/components/EmptyState';
import { LigneFiltres } from '@/features/etablissements/components/LigneFiltres';
import { ListRow } from '@/shared/components/ListRow';
import { PucesDefilantes } from '@/shared/components/PucesDefilantes';
import { Screen } from '@/shared/components/Screen';
import { YearPicker } from '@/shared/components/YearPicker';
import { TuilesChiffres } from '@/features/commercial/components/TuilesChiffres';
import { useDonneesCommerciales } from '@/features/commercial/hooks/useDonneesCommerciales';
import { lireArchiveCommercial } from '@/features/commercial/repository';
import {
  clientsARelancer,
  produitDeLaVente,
  statistiquesVentes,
} from '@/features/commercial/services/statistiques';
import { produitDeLaVisite, ventesDesVisites } from '@/features/commercial/services/ventesAgritourisme';
import type { VisiteAgritourisme } from '@/features/commercial/types';
import {
  CATEGORIES_VENTE_ATELIER,
  JOURS_CLIENT_A_RELANCER,
  PERIMETRE_VENTES_AGRITOURISME,
  PERIMETRE_VENTES_ATELIER,
  VUE_VENTES,
  type VueVentes,
} from '@/shared/constants/commercial';
import { LOCALE } from '@/shared/constants/format';
import { ROUTES } from '@/shared/constants/routes';
import { commonStyles } from '@/shared/styles/commonStyles';
import { styles } from '@/shared/styles/commercial/Commercial.styles';
import { NOMS_MOIS_COURTS } from '@/shared/textes/libelles';
import { TEXTES } from '@/shared/textes';
import { formatDateFR, formatMontant, todayISO } from '@/shared/utils/dates';
import { nomComplet } from '@/shared/utils/personne';

const T = TEXTES.commercial.ventes;

const nombre = (valeur: number): string => valeur.toLocaleString(LOCALE, { maximumFractionDigits: 2 });

/**
 * Les ventes en chiffres : le chiffre d'affaires, le panier moyen, puis par produit, par client et par mois, ce qui reste à
 * encaisser et les clients à relancer. L'année se choisit comme ailleurs (ou toutes les années ensemble).
 */
export default function VentesClients() {
  const router = useRouter();
  const donnees = useDonneesCommerciales();
  const { vue: vueDuLien, perimetre, [PARAMETRE_CATEGORIES]: parametreCategories } = useLocalSearchParams<{ vue?: string; perimetre?: string; categorie?: string }>();
  // Ouvert depuis une catégorie de clients (entreprises, particuliers…) : seulement les ventes de ses contacts.
  const categories = useMemo(() => categoriesDuLien(parametreCategories), [parametreCategories]);
  /** Le lien de l'atelier ne montre que les produits finis : fromage, charcuterie, viande. */
  const atelier = perimetre === PERIMETRE_VENTES_ATELIER;
  /** Le lien de l'agritourisme ne montre que les visites réalisées : leurs formules, leurs groupes, leurs personnes. */
  const agritourisme = perimetre === PERIMETRE_VENTES_AGRITOURISME;
  const [visites, setVisites] = useState<VisiteAgritourisme[]>([]);
  useFocusEffect(
    useCallback(() => {
      if (!agritourisme) return;
      lireArchiveCommercial()
        .then((archive) => setVisites(archive.visites))
        .catch(() => undefined);
    }, [agritourisme]),
  );
  const ventes = useMemo(
    () =>
      agritourisme
        ? ventesDesVisites(visites, donnees.regrouper ? undefined : donnees.annee)
        : deCesCategories(
            atelier ? donnees.ventes.filter((v) => CATEGORIES_VENTE_ATELIER.includes(v.categorie)) : donnees.ventes,
            donnees.clients,
            categories,
          ),
    [agritourisme, atelier, visites, donnees.regrouper, donnees.annee, donnees.ventes, donnees.clients, categories],
  );
  const toutesVentes = useMemo(
    () =>
      agritourisme
        ? ventesDesVisites(visites)
        : deCesCategories(
            atelier ? donnees.toutesVentes.filter((v) => CATEGORIES_VENTE_ATELIER.includes(v.categorie)) : donnees.toutesVentes,
            donnees.clients,
            categories,
          ),
    [agritourisme, atelier, visites, donnees.toutesVentes, donnees.clients, categories],
  );
  /** Les mots de l'écran : ceux des visites (formules, groupes) pour l'agritourisme, ceux des ventes sinon. */
  const A = TEXTES.commercial.ventes.agritourisme;
  const mots = agritourisme ? A : T;
  const titre = agritourisme ? A.titre : atelier ? TEXTES.commercial.ventes.atelier.titre : T.titre;
  const aide = agritourisme ? A.aide : atelier ? TEXTES.commercial.ventes.atelier.aide : undefined;
  /** La vue que le lien ouvre (les paiements à encaisser, les clients à relancer), sinon les produits. */
  const vueOuverte: VueVentes | 'encaisser' | 'relancer' =
    vueDuLien === 'encaisser' || vueDuLien === 'relancer' ? vueDuLien : VUE_VENTES.PRODUITS;
  // Un choix fait sur l'écran vaut pour le lien qui l'a ouvert ; un autre lien ouvre sa propre vue.
  const [choix, setChoix] = useState<{ lien?: string; vue: VueVentes | 'encaisser' | 'relancer' } | null>(
    null,
  );
  const vue = choix && choix.lien === vueDuLien ? choix.vue : vueOuverte;
  const setVue = (v: VueVentes | 'encaisser' | 'relancer') => setChoix({ lien: vueDuLien, vue: v });
  const [moisChoisi, setMoisChoisi] = useState<string | null>(null);
  const aujourdhui = todayISO();

  const stats = useMemo(
    () =>
      statistiquesVentes(
        ventes,
        aujourdhui,
        T.client.sansNom,
        agritourisme ? produitDeLaVisite : produitDeLaVente,
      ),
    [ventes, aujourdhui, agritourisme],
  );
  const aRelancer = useMemo(
    () => clientsARelancer(donnees.clients, toutesVentes, aujourdhui, JOURS_CLIENT_A_RELANCER),
    [donnees.clients, toutesVentes, aujourdhui],
  );

  const ouvrirClient = (nomAffiche: string) => {
    const fiche = donnees.clients.find((c) => nomComplet(c) === nomAffiche);
    if (fiche) router.push(ROUTES.ficheClient(fiche.id) as never);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: titre }} />
      {aide ? <Text style={commonStyles.note}>{aide}</Text> : null}
      <LigneFiltres>
        <YearPicker
          annees={donnees.annees}
          value={donnees.annee}
          onChange={donnees.setAnneeActive}
          tout={donnees.regrouper}
          onChoisirTout={donnees.choisirToutesAnnees}
        />
      </LigneFiltres>
      <TuilesChiffres
        tuiles={[
          { cle: 'total', libelle: T.cartes.total, valeur: formatMontant(stats.total) },
          { cle: 'nombre', libelle: mots.cartes.nombre, valeur: String(stats.nombre) },
          { cle: 'panier', libelle: mots.cartes.panier, valeur: formatMontant(stats.panierMoyen) },
          ...(stats.totalImpaye > 0
            ? [
                {
                  cle: 'impaye',
                  libelle: T.cartes.aEncaisser,
                  valeur: formatMontant(stats.totalImpaye),
                  alerte: true,
                },
              ]
            : []),
        ]}
      />
      <PucesDefilantes
        puces={[
          { valeur: VUE_VENTES.PRODUITS, label: mots.vues.produits },
          { valeur: VUE_VENTES.CLIENTS, label: mots.vues.clients },
          { valeur: VUE_VENTES.MOIS, label: T.vues.mois },
          { valeur: 'encaisser', label: T.vues.aEncaisser },
          { valeur: 'relancer', label: T.vues.aRelancer },
        ]}
        valeur={vue}
        onChoisir={setVue}
      />

      {vue === VUE_VENTES.PRODUITS ? (
        stats.produits.length === 0 ? (
          <EmptyState title={T.aucune} />
        ) : (
          <BlocLignes>
            {stats.produits.map((p) => (
              <ListRow
                key={p.cle}
                title={p.libelle}
                subtitle={`${T.produit.detail(
                  nombre(p.quantite),
                  p.unite,
                  p.prixMoyen !== undefined ? formatMontant(p.prixMoyen) : undefined,
                )} · ${mots.produit.nombreDeVentes(p.nombre)}`}
                trailing={<Text style={commonStyles.lineBold}>{formatMontant(p.montant)}</Text>}
              />
            ))}
          </BlocLignes>
        )
      ) : null}

      {vue === VUE_VENTES.CLIENTS ? (
        stats.clients.length === 0 ? (
          <EmptyState title={T.aucune} />
        ) : (
          <BlocLignes>
            {stats.clients.map((c) => (
              <ListRow
                key={c.client}
                title={c.client}
                subtitle={mots.client.detail(c.nombre, formatDateFR(c.derniere))}
                trailing={<Text style={commonStyles.lineBold}>{formatMontant(c.montant)}</Text>}
                onPress={() => ouvrirClient(c.client)}
              />
            ))}
          </BlocLignes>
        )
      ) : null}

      {vue === VUE_VENTES.MOIS ? (
        stats.total === 0 ? (
          <EmptyState title={T.aucune} />
        ) : (
          <>
            <ColonnesVerticales
              colonnes={stats.parMois.map((valeur, i) => ({
                cle: String(i),
                libelle: NOMS_MOIS_COURTS[i],
                valeur,
                texteValeur: '',
                pleine: valeur === Math.max(...stats.parMois),
              }))}
              choisie={moisChoisi}
              onChoisir={setMoisChoisi}
              titreAxe={T.graphique.axe}
              formaterGraduation={T.graphique.graduation}
            />
            {moisChoisi !== null ? (
              <Text style={commonStyles.lineBold}>
                {T.graphique.mois(
                  NOMS_MOIS_COURTS[Number(moisChoisi)],
                  formatMontant(stats.parMois[Number(moisChoisi)]),
                )}
              </Text>
            ) : null}
          </>
        )
      ) : null}

      {vue === 'encaisser' ? (
        stats.impayes.length === 0 ? (
          <EmptyState title={T.aEncaisser.aucune} />
        ) : (
          <View style={commonStyles.gap6}>
            <Text style={commonStyles.lineBold}>{T.aEncaisser.total(formatMontant(stats.totalImpaye))}</Text>
            <BlocLignes>
              {stats.impayes.map(({ vente, retard }) => (
                <ListRow
                  key={vente.id}
                  title={vente.client || T.client.sansNom}
                  subtitle={
                    <Text style={retard > 0 ? styles.alerte : undefined}>
                      {retard > 0
                        ? T.aEncaisser.retard(retard)
                        : vente.echeance
                          ? T.aEncaisser.echeance(formatDateFR(vente.echeance))
                          : T.aEncaisser.sansEcheance}
                    </Text>
                  }
                  trailing={<Text style={commonStyles.lineBold}>{formatMontant(vente.prix ?? 0)}</Text>}
                  onPress={() =>
                    router.push(
                      (agritourisme
                        ? ROUTES.visiteDesVentes(vente.id)
                        : ROUTES.venteDesVentes(vente.id)) as never,
                    )
                  }
                />
              ))}
            </BlocLignes>
          </View>
        )
      ) : null}

      {vue === 'relancer' ? (
        <View style={commonStyles.gap6}>
          <Text style={commonStyles.muted}>{T.aRelancer.aide(JOURS_CLIENT_A_RELANCER)}</Text>
          {aRelancer.length === 0 ? (
            <EmptyState title={T.aRelancer.aucun} />
          ) : (
            <BlocLignes>
              {aRelancer.map((a) => (
                <ListRow
                  key={a.client.id}
                  title={a.nomAffiche}
                  subtitle={T.aRelancer.detail(a.jours, formatDateFR(a.derniere))}
                  trailing={
                    a.client.telephone ? (
                      <Text
                        style={commonStyles.lineBold}
                        onPress={() => Linking.openURL(`tel:${a.client.telephone}`)}
                      >
                        {T.aRelancer.appeler}
                      </Text>
                    ) : undefined
                  }
                  onPress={() => router.push(ROUTES.ficheClient(a.client.id) as never)}
                />
              ))}
            </BlocLignes>
          )}
        </View>
      ) : null}
    </Screen>
  );
}
