import { describe, expect, it } from 'vitest';
import { estLaPageOuverte, routeLaPlusPrecise } from '@/shared/navigation/pageOuverte';

describe('la page ouverte dans le menu en arbre', () => {
  it('une route sans paramètre correspond à son adresse', () => {
    expect(estLaPageOuverte('/comptabilite/liste', '/comptabilite/liste', {})).toBe(true);
    expect(estLaPageOuverte('/comptabilite/liste', '/comptabilite/contacts', {})).toBe(false);
  });

  it('chaque lieu a sa propre adresse : seul celui de la page s’allume', () => {
    expect(estLaPageOuverte('/ferme/atelier/lieu/animaux', '/ferme/atelier/lieu/animaux', {})).toBe(true);
    expect(estLaPageOuverte('/ferme/atelier/lieu/grange', '/ferme/atelier/lieu/animaux', {})).toBe(false);
    expect(estLaPageOuverte('/ferme/atelier/lieu/boucles', '/ferme/atelier/lieu/animaux', {})).toBe(false);
  });

  it('une route à plusieurs paramètres les demande tous', () => {
    expect(estLaPageOuverte('/a?x=1&y=2', '/a', { x: '1', y: '2', z: '3' })).toBe(true);
    expect(estLaPageOuverte('/a?x=1&y=2', '/a', { x: '1' })).toBe(false);
  });
});

describe('la route la plus précise', () => {
  it('l’accueil d’un côté l’emporte sur l’accueil simple', () => {
    const routes = ['/', '/?accueil=retour&interieur=exploitation', '/?accueil=retour&interieur=transformation'];
    const parametres = { accueil: 'retour', interieur: 'transformation' };
    expect(routeLaPlusPrecise(routes, '/', parametres)).toBe('/?accueil=retour&interieur=transformation');
    expect(routeLaPlusPrecise(routes, '/', {})).toBe('/');
    expect(routeLaPlusPrecise(routes, '/autre', {})).toBeUndefined();
  });
});
