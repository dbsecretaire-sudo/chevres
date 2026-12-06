import { Redirect } from 'expo-router';
import { ROUTES } from '@/shared/constants/routes';

/** L'ancienne adresse du Commerce : elle ouvre les Documents, avec le groupe « Commerce » déplié. */
export default function FermeCommerce() {
  return <Redirect href={ROUTES.FERME_COMMERCE as never} />;
}
