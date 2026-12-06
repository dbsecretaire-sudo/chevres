import { describe, expect, it } from 'vitest';
import {
  choixTypesDocument,
  nomTypeDocument,
  typesDocumentDOffice,
} from '@/features/settings/services/listesDeChoix';
import { avecChoixAjoute, avecChoixMasque, avecChoixRenomme } from '@/features/settings/services/listesPerso';
import { TYPE_DOCUMENT_TERRAIN } from '@/shared/constants/controles';

describe('types de document personnalisables', () => {
  it("la parcelle n'est pas d'office dans la liste, et elle est toujours proposée en tête", () => {
    expect(typesDocumentDOffice().map((t) => t.id)).not.toContain(TYPE_DOCUMENT_TERRAIN.PARCELLE);
    const proposes = choixTypesDocument(undefined);
    expect(proposes[0].id).toBe(TYPE_DOCUMENT_TERRAIN.PARCELLE);
    expect(proposes.map((t) => t.id)).toContain(TYPE_DOCUMENT_TERRAIN.ASSURANCE_RECOLTE);
  });

  it('un type masqué ne se propose plus, sauf celui déjà choisi', () => {
    const perso = avecChoixMasque(undefined, TYPE_DOCUMENT_TERRAIN.REGISTRE_PARCELLAIRE, true);
    expect(choixTypesDocument(perso).map((t) => t.id)).not.toContain(TYPE_DOCUMENT_TERRAIN.REGISTRE_PARCELLAIRE);
    expect(choixTypesDocument(perso, TYPE_DOCUMENT_TERRAIN.REGISTRE_PARCELLAIRE).map((t) => t.id)).toContain(
      TYPE_DOCUMENT_TERRAIN.REGISTRE_PARCELLAIRE,
    );
  });

  it("un type renommé ou ajouté donne son nom au document", () => {
    let perso = avecChoixRenomme(undefined, TYPE_DOCUMENT_TERRAIN.ASSURANCE_RECOLTE, 'Assurance MSA');
    perso = avecChoixAjoute(perso, 'Attestation de formation');
    expect(nomTypeDocument(TYPE_DOCUMENT_TERRAIN.ASSURANCE_RECOLTE, perso)).toBe('Assurance MSA');
    const ajoute = choixTypesDocument(perso).find((t) => t.nom === 'Attestation de formation');
    expect(ajoute?.perso).toBe(true);
    expect(nomTypeDocument(ajoute?.id ?? '', perso)).toBe('Attestation de formation');
  });

  it('la parcelle garde son nom, même avec des réglages', () => {
    expect(nomTypeDocument(TYPE_DOCUMENT_TERRAIN.PARCELLE, undefined)).toBe('Parcelle');
  });
});
