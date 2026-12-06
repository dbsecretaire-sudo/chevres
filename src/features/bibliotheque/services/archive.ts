import { ajouterDocument } from '@/features/bibliotheque/repository';
import { rangerFichier } from '@/features/fichiers/services/pieces';
import { MIME_FICHIER } from '@/shared/constants/fichiers';
import { generateId } from '@/shared/utils/id';

/**
 * Garde une copie d'un document qui vient d'être généré dans la bibliothèque (un historique de tous les PDF). Sur le téléphone et le bureau,
 * l'échec est silencieux : le document s'envoie quand même. Sur le web (`uri` est alors un data URI), la copie part directement vers le serveur :
 * son échec doit se voir, avec sa raison (trop lourd, compte non autorisé…), donc il remonte.
 */
export async function archiverDocument(uri: string, nomFichier: string, titre: string, options: { pasDeSilence?: boolean } = {}): Promise<void> {
  try {
    const piece = await rangerFichier({ uri, nom: nomFichier, mime: MIME_FICHIER.PDF });
    await ajouterDocument({ id: generateId(), titre, nomFichier, genereLe: new Date().toISOString(), piece });
  } catch (erreur) {
    if (options.pasDeSilence) throw erreur;
    // La bibliothèque est un plus : on ne gêne pas l'envoi du document.
  }
}
