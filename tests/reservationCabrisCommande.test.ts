import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it } from 'vitest';
import { listTousLesAnimauxDeLEspece, saveChevre } from '@/features/cheptel/repository/chevres';
import { reserver, reservesDeLaCommande } from '@/features/cheptel/services/reservations';
import { loadAllYears } from '@/shared/storage/localStore';
import { CATEGORIE_STOCKAGE } from '@/shared/constants/stockage';
import { STATUT_CHEVRE } from '@/shared/constants/cheptel';
import type { Chevre } from '@/features/cheptel/types';

const chevreau = (id: string): Chevre =>
  ({
    id,
    numeroBoucle: '',
    dateNaissance: '2026-12-01',
    statut: STATUT_CHEVRE.VIVANTE,
    sexe: 'M',
  }) as unknown as Chevre;

describe('réserver des cabris pour une commande (mode simple) tient dans le cheptel', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('la réservation écrite sur une fiche sans boucle se relit ensuite', async () => {
    await saveChevre(chevreau('k1'));
    await saveChevre(chevreau('k2'));
    const reservation = { client: 'Alain Angeli Boulanger', clientId: 'cl1', commandeId: 'cmd10', date: '2026-12-06' };
    await saveChevre(reserver(chevreau('k1'), reservation));
    await saveChevre(reserver(chevreau('k2'), reservation));

    const relus = await loadAllYears(CATEGORIE_STOCKAGE.CHEPTEL);
    expect((relus as Chevre[]).filter((a) => a.reservation?.commandeId === 'cmd10').map((a) => a.id).sort()).toEqual(['k1', 'k2']);
    const depuisLaListe = await listTousLesAnimauxDeLEspece();
    expect(reservesDeLaCommande(depuisLaListe, 'cmd10')).toHaveLength(2);
  });
});
