import { describe, expect, it } from 'vitest';
import {
  enregistrerConvention,
  enregistrerParcelleExploitant,
  listConventions,
  listParcellesExploitant,
  remplacerConventionsEtParcelles,
  supprimerConvention,
  supprimerParcelleExploitant,
} from '@/features/exploitation/repository/conventions';
import { hectares, superficieDesConventions, superficieTotale } from '@/features/exploitation/services/conventions';

describe('calculs des conventions', () => {
  it('additionne les superficies, une superficie absente comptant pour zéro', () => {
    expect(superficieTotale([{ superficie: 2.4 }, { superficie: 1.1 }, {}])).toBeCloseTo(3.5);
  });

  it('additionne les parcelles de toutes les conventions', () => {
    const conventions = [
      { id: 'c1', proprietaire: 'A', parcelles: [{ id: 'p1', cadastre: 'C 1', superficie: 2 }] },
      { id: 'c2', proprietaire: 'B', parcelles: [{ id: 'p2', cadastre: 'D 2', superficie: 3.25 }] },
    ];
    expect(superficieDesConventions(conventions)).toBeCloseTo(5.25);
  });

  it('écrit les hectares à la française, deux décimales au plus', () => {
    expect(hectares(2.4)).toBe('2,4');
    expect(hectares(12)).toBe('12');
    expect(hectares(1.234)).toBe('1,23');
  });
});

describe('conventions et parcelles de l’exploitant', () => {
  it('enregistre, modifie puis supprime une convention', async () => {
    const creee = await enregistrerConvention({
      proprietaire: 'Propriétaire test convention',
      debut: '2024-01-01',
      parcelles: [{ id: 'p-a', cadastre: 'C 10', superficie: 1.5 }],
    });
    expect(await listConventions()).toContainEqual(expect.objectContaining({ id: creee.id, proprietaire: 'Propriétaire test convention' }));

    await enregistrerConvention({ ...creee, parcelles: [{ id: 'p-a', cadastre: 'C 10', superficie: 2 }] });
    const modifiee = (await listConventions()).find((c) => c.id === creee.id);
    expect(modifiee?.parcelles[0].superficie).toBe(2);
    expect((await listConventions()).filter((c) => c.id === creee.id)).toHaveLength(1);

    await supprimerConvention(creee.id);
    expect((await listConventions()).some((c) => c.id === creee.id)).toBe(false);
  });

  it('enregistre, modifie puis supprime une parcelle de l’exploitant', async () => {
    const creee = await enregistrerParcelleExploitant({ cadastre: 'ZA 7', commune: 'Pianellu', superficie: 0.8 });
    expect(await listParcellesExploitant()).toContainEqual(expect.objectContaining({ id: creee.id, cadastre: 'ZA 7' }));

    await supprimerParcelleExploitant(creee.id);
    expect((await listParcellesExploitant()).some((p) => p.id === creee.id)).toBe(false);
  });

  it('remplace les conventions et les parcelles d’une sauvegarde', async () => {
    await remplacerConventionsEtParcelles(
      [{ id: 'restaure', proprietaire: 'Restauré', parcelles: [] }],
      [{ id: 'restaure-p', cadastre: 'B 3', superficie: 4 }],
    );
    expect((await listConventions()).map((c) => c.id)).toEqual(['restaure']);
    expect((await listParcellesExploitant()).map((p) => p.id)).toEqual(['restaure-p']);
  });
});
