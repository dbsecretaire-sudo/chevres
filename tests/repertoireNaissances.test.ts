import { describe, expect, it } from 'vitest';
import { repertoireDesMeres } from '@/features/cheptel/services/repertoireNaissances';
import type { Chevre } from '@/features/cheptel/types';

const petit = (id: string, mere: string | undefined, dateNaissance: string) =>
  ({ id, mereNumeroBoucle: mere, dateNaissance }) as unknown as Chevre;

const AUJOURDHUI = '2026-12-01';

describe('repertoireDesMeres', () => {
  it('garde les mères qui ont mis bas dans les six derniers mois', () => {
    const r = repertoireDesMeres([petit('a', '40035', '2026-11-30')], AUJOURDHUI);
    expect(r.map((m) => m.mere)).toEqual(['40035']);
  });

  it('écarte une mise bas plus ancienne que six mois', () => {
    expect(repertoireDesMeres([petit('a', '40001', '2026-05-31')], AUJOURDHUI)).toEqual([]);
  });

  it('accepte la mise bas exactement six mois avant', () => {
    expect(repertoireDesMeres([petit('a', '40001', '2026-06-01')], AUJOURDHUI)).toHaveLength(1);
  });

  it('écarte une naissance dans le futur', () => {
    expect(repertoireDesMeres([petit('a', '40001', '2026-12-02')], AUJOURDHUI)).toEqual([]);
  });

  it('écarte une naissance sans mère', () => {
    expect(repertoireDesMeres([petit('a', undefined, '2026-11-30')], AUJOURDHUI)).toEqual([]);
  });

  it('regroupe les petits d’une même mère et garde la dernière mise bas', () => {
    const [m] = repertoireDesMeres(
      [petit('a', '30005', '2026-11-13'), petit('b', '30005', '2026-11-13'), petit('c', '30005', '2026-10-02')],
      AUJOURDHUI,
    );
    expect(m.petits).toHaveLength(3);
    expect(m.derniereMiseBas).toBe('2026-11-13');
  });

  it('trie par numéro de boucle, les nombres dans l’ordre (2 avant 10)', () => {
    const r = repertoireDesMeres(
      [petit('a', '10', '2026-11-30'), petit('b', '2', '2026-11-30'), petit('c', '50106', '2026-11-30')],
      AUJOURDHUI,
    );
    expect(r.map((m) => m.mere)).toEqual(['2', '10', '50106']);
  });
});
