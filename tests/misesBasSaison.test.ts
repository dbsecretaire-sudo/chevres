import { describe, expect, it } from 'vitest';
import { derniereMiseBasParMere } from '@/features/cheptel/services/misesBasSaison';
import type { Chevre } from '@/features/cheptel/types';

const petit = (mere: string, dateNaissance: string) => ({ mereNumeroBoucle: mere, dateNaissance }) as Chevre;

describe('dernière mise bas', () => {
  it('la dernière mise bas d’une mère est la naissance la plus récente de ses petits, toutes années confondues', () => {
    const cheptel = [petit('40005', '2025-03-12'), petit('40005', '2026-01-15'), petit('40005', '2024-06-30'), petit('40006', '2024-12-20')];
    expect(derniereMiseBasParMere(cheptel)).toEqual({ '40005': '2026-01-15', '40006': '2024-12-20' });
  });

  it('une mère sans petit n’apparaît pas', () => {
    expect(derniereMiseBasParMere([{ mereNumeroBoucle: undefined, dateNaissance: '2026-01-01' } as Chevre])).toEqual({});
  });
});
