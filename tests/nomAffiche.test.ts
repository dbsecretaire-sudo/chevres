import { describe, expect, it } from 'vitest';
import { LONGUEUR_PSEUDO_MAX, nomAffiche } from '@/features/compte/profil';

describe('le nom affiché du compte', () => {
  it('sans pseudo enregistré, c’est l’identifiant du compte qui s’affiche', () => {
    expect(nomAffiche(undefined, 'bauwens.delphine@gmail.com')).toBe('bauwens.delphine@gmail.com');
    expect(nomAffiche('', 'bauwens.delphine@gmail.com')).toBe('bauwens.delphine@gmail.com');
  });

  it('avec un pseudo, c’est le pseudo qui s’affiche', () => {
    expect(nomAffiche('Dédé', 'bauwens.delphine@gmail.com')).toBe('Dédé');
  });

  it('la longueur maximale d’un pseudo est donnée à l’interface', () => {
    expect(LONGUEUR_PSEUDO_MAX).toBe(40);
  });
});
