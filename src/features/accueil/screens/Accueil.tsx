import { Redirect } from 'expo-router';
import { useRole } from '@/features/roles/context/RoleContext';
import { ROLE } from '@/shared/constants/roles';
import AccueilExploitation from '@/features/accueil/screens/AccueilExploitation';

/** L'accueil de la ferme, en images : c'est le seul accueil (l'accueil classique en liste a été retiré). */
export default function Accueil() {
  const { role } = useRole();
  // Le mode normal a sa propre page d'accueil : l'accueil de la ferme y renvoie.
  if (role === ROLE.BERGER) return <Redirect href="/berger" />;
  return <AccueilExploitation />;
}
