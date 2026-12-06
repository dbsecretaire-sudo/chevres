import type { PropsWithChildren } from 'react';
import { useRole } from '@/features/roles/context/RoleContext';

/** Tant que le mode du compte n'est pas connu (une fraction de seconde), rien ne s'ouvre. Le mode se bascule ensuite depuis l'avatar. */
export function PorteDuRole({ children }: PropsWithChildren) {
  const { role } = useRole();
  return role ? <>{children}</> : null;
}
